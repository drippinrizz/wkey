import projection from './crt-projection.json';
import { broadcast } from './crt-programs';
import { dashboardLayout, ease, throughGlass } from './crt-layout';

async function picture(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// This contour uses the cabinet model's measured aperture and camera basis. With
// both the rim and signal in its coordinates, reversing the journey retraces it.
function aperture() {
  const path = new Path2D();
  const { center, right, down, exponent } = projection;
  for (let i = 0; i <= 192; i++) {
    const a = (i * Math.PI) / 96,
      c = Math.cos(a),
      s = Math.sin(a);
    const u = Math.sign(c) * Math.abs(c) ** (2 / exponent),
      v = Math.sign(s) * Math.abs(s) ** (2 / exponent);
    const x = center[0] + right[0] * u,
      y = center[1] + right[1] * u + down[1] * v;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}
export async function openReceiver(canvas: HTMLCanvasElement) {
  const [shell, ...cast] = await Promise.all([
    picture('/home/tv/receiver.webp'),
    ...['toast', 'gelatinous-slime', 'wireclip', 'paperbag'].map((name) =>
      picture('/home/club/' + name + '-poses.webp'),
    ),
  ]);
  const g = canvas.getContext('2d', { alpha: false });
  if (!g) throw new Error('Canvas unavailable');
  const glass = aperture(),
    art = { cast };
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
    const { center, right, down, width, height } = projection;
    const camera = ease(0, throughGlass, progress);
    if (camera === 1) {
      broadcast(g, dashboardLayout(w, h), w, h, art, time, progress, station);
      return;
    }
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    const start = Math.min(w / width, h / height) * 0.83;
    const end = Math.max(w / (2 * right[0]), h / (2 * down[1])) * 1.48;
    const scale = start * (end / start) ** camera;
    const x = w / 2 + (center[0] - width / 2) * start * (1 - camera);
    const y = h * 0.5 + (center[1] - height / 2) * start * (1 - camera);
    const lean = right[1] / right[0];
    g.save();
    g.translate(x, y);
    g.transform(scale, -scale * lean * camera, 0, scale, 0, 0);
    g.translate(-center[0], -center[1]);
    g.drawImage(shell, 0, 0, width, height);
    g.clip(glass);
    g.setTransform(px / w, 0, 0, py / h, 0, 0);
    g.translate(x, y);
    g.transform(1, lean * (1 - camera), 0, 1, 0, 0);
    const viewW = Math.min(w, right[0] * scale * 2 + 0.8),
      viewH = Math.min(h, down[1] * scale * 2 + 0.8);
    g.translate(-viewW / 2, -viewH / 2);
    broadcast(g, dashboardLayout(viewW, viewH), viewW, viewH, art, time, progress, station);
    g.restore();
    if (progress < 0.115) {
      g.save();
      g.globalAlpha = 1 - ease(0.035, 0.115, progress);
      g.textAlign = 'center';
      g.fillStyle = '#d4dec9';
      g.font = '15px Arial, sans-serif';
      g.fillText('Scroll into the TV', w / 2, Math.min(h - 27, h / 2 + height * start * 0.5 + 24));
      g.restore();
    }
  };
}
