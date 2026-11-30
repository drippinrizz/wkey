import { broadcast } from './crt-programs';
import { dashboardLayout, ease, throughGlass } from './crt-layout';
import { lastView, loadTurn, views } from './crt-turn';

async function picture(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// The lip of the model is a seventh-order superellipse. Work in glass coordinates
// so that rim, reflection and signal describe one surface throughout the move.
function aperture() {
  const path = new Path2D();
  for (let i = 0; i <= 160; i++) {
    const a = (i * Math.PI) / 80,
      c = Math.cos(a),
      s = Math.sin(a);
    const x = Math.sign(c) * Math.abs(c) ** (2 / 7),
      y = Math.sign(s) * Math.abs(s) ** (2 / 7);
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export async function openReceiver(canvas: HTMLCanvasElement) {
  const [turntable, cast] = await Promise.all([
    loadTurn(),
    Promise.all(
      ['toast', 'gelatinous-slime', 'wireclip', 'paperbag'].map((name) =>
        picture('/home/club/' + name + '-poses.webp'),
      ),
    ),
  ]);
  const g = canvas.getContext('2d', { alpha: false });
  if (!g) throw new Error('Canvas unavailable');
  const glass = aperture(),
    art = { cast };
  const [, , faceX, , faceY] = views[lastView];
  return function paint(w: number, h: number, progress: number, station: number, time: number) {
    if (!w || !h) return;
    const density = Math.min(window.devicePixelRatio || 1, 1.5, 1512 / w, 1260 / h);
    const px = Math.round(w * density),
      py = Math.round(h * density);
    if (canvas.width !== px || canvas.height !== py) {
      canvas.width = px;
      canvas.height = py;
    }
    g.setTransform(px / w, 0, 0, py / h, 0, 0);
    if (progress >= throughGlass) {
      broadcast(g, dashboardLayout(w, h), w, h, art, time, progress, station);
      const exit = ease(1, 1.32, progress);
      if (exit > 0) {
        g.fillStyle = `rgba(12, 13, 11, ${exit * 0.78})`;
        g.fillRect(0, 0, w, h);
      }
      return;
    }

    const swivel = ease(-0.25, 0.215, progress);
    const position = lastView * swivel;
    const {
      image,
      projection: [cx, cy, sourceX, sourceTilt, sourceY],
    } = turntable(position);
    const i = Math.floor(position),
      a = views[i],
      b = views[Math.min(lastView, i + 1)];
    const fraction = position - i;
    const start = Math.max(h / 620, w / 1050);
    const end = Math.max(w / (2 * faceX), h / (2 * faceY)) * 1.25;
    // Track out from the seam just far enough to read the machine. The following
    // push takes over while the camera is still arcing around the cabinet.
    const pullback = 1 - ease(-0.29, -0.025, progress);
    const scale = start * (1 + 1.65 * pullback) * (end / start) ** ease(-0.08, throughGlass, progress);
    const rx = mix(a[2], b[2], fraction) * scale;
    const tilt = mix(a[3], b[3], fraction) * scale;
    const ry = mix(a[4], b[4], fraction) * scale;
    const center = ease(-0.22, 0.21, progress);
    const x = w * (mix(0.21, 0.5, center) - 0.23 * pullback);
    const y = h * mix(0.79, 0.5, center);

    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(x, y);
    const ax = rx / sourceX,
      by = ry / sourceY,
      ay = (tilt - by * sourceTilt) / sourceX;
    // Interpolate camera geometry between exposures. Even a sub-frame scroll moves
    // the glass, and the sidewall carries the parallax of the photographed turn.
    g.transform(ax, ay, 0, by, 0, 0);
    g.drawImage(image, -cx, -cy);
    g.restore();

    g.save();
    g.transform(rx, tilt, 0, ry, x, y);
    g.clip(glass);
    // A sliver of the preceding green room grazes the unpowered glass.
    const glint = g.createLinearGradient(-1, -0.75, 0.25 + 0.02 * Math.sin(time * 0.65), 0.55);
    glint.addColorStop(0, 'rgba(217,235,190,.20)');
    glint.addColorStop(0.31, 'rgba(161,181,145,.065)');
    glint.addColorStop(0.34, 'rgba(161,181,145,0)');
    g.globalAlpha = 1 - ease(-0.025, 0.095, progress);
    g.fillStyle = glint;
    g.fillRect(-1, -1, 2, 2);
    g.globalAlpha = 1;
    const ignition = ease(-0.08, -0.005, progress);
    const opening = ease(0.004, 0.093, progress);
    if (ignition > 0) {
      const slit = 0.0035 + opening;
      g.scale(ignition, slit);
      g.clip(glass);
      g.scale(1 / ignition, 1 / slit);
      g.fillStyle = 'rgb(180,204,140)';
      g.globalAlpha = ignition;
      g.fillRect(-1, -1, 2, 2);
      if (opening > 0) {
        g.globalAlpha = ease(0, 0.13, opening);
        const facing = rx / (faceX * scale);
        const viewW = Math.min((2 * Math.max(x, w - x)) / facing, 2 * faceX * scale);
        const viewH = Math.min(2 * (Math.max(y, h - y) + Math.abs(tilt)), 2 * ry);
        // Rectify the broadcast as the lens reaches the glass. By the crossing
        // the screen uses exactly the coordinate system of the dashboard.
        g.scale(1 / (faceX * scale), 1 / ry);
        g.translate(-viewW / 2, -viewH / 2);
        broadcast(g, dashboardLayout(viewW, viewH), viewW, viewH, art, time, progress, station);
      }
    }
    g.restore();
    if (progress < 0.06) {
      g.save();
      g.globalAlpha = 1 - ease(-0.01, 0.06, progress);
      g.font = '13px Arial, sans-serif';
      g.fillStyle = '#edece4';
      g.fillText('↓  Scroll to tune', Math.max(22, w * 0.045), h - 27);
      g.restore();
    }
  };
}
