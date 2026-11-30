import { ease, stations, type DashboardLayout } from './crt-layout';

type Pen = CanvasRenderingContext2D;
export type BroadcastArt = { lens: HTMLImageElement; cast: HTMLImageElement };
const tau = Math.PI * 2;
const glyphs: Record<string, string> = {
  A: 'M0 7V2L2 0H6L7 1V7M0 4H7',
  B: 'M0 7V0H6L7 1V2.5L6 3.5H0M6 3.5L7 4.5V6L6 7H0',
  C: 'M7 0H1L0 1V6L1 7H7',
  D: 'M0 7V0H5L7 2V5L5 7Z',
  E: 'M7 0H0V7H7M0 3.5H6',
  F: 'M7 0H0V7M0 3.5H6',
  G: 'M7 0H1L0 1V6L1 7H7V4H4',
  H: 'M0 0V7M7 0V7M0 3.5H7',
  I: 'M1 0V7',
  K: 'M0 0V7M7 0L2 3.5L7 7M0 3.5H2',
  L: 'M0 0V7H7',
  M: 'M0 7V0H1.5L4 3.5L6.5 0H8V7',
  N: 'M0 7V0H1L6 7H7V0',
  O: 'M1 0H6L7 1V6L6 7H1L0 6V1Z',
  P: 'M0 7V0H6L7 1V3L6 4H0',
  R: 'M0 7V0H6L7 1V3L6 4H0M4 4L7 7',
  S: 'M7 0H1L0 1V2.5L1 3.5H6L7 4.5V6L6 7H0',
  T: 'M0 0H7M3.5 0V7',
  U: 'M0 0V6L1 7H6L7 6V0',
  V: 'M0 0L3 7H4L7 0',
  W: 'M0 0L1.5 7H3L4 3L5 7H6.5L8 0',
  Y: 'M0 0L3.5 3.5L7 0M3.5 3.5V7',
  '0': 'M1 0H6L7 1V6L6 7H1L0 6V1Z',
  '2': 'M0 0H6L7 1V3L6 4H1L0 5V7H7',
  '3': 'M0 0H6L7 1V2.5L6 3.5H2M6 3.5L7 4.5V6L6 7H0',
  '4': 'M5 0L0 4H7M5 0V7',
  X: 'M0 0L7 7M7 0L0 7',
};
const paths = new Map<string, Path2D>();
function lettering(g: Pen, word: string, x: number, y: number, height: number, ink: string) {
  g.save();
  g.translate(x, y);
  g.scale(height / 7, height / 7);
  g.lineWidth = 1.25;
  g.lineJoin = 'bevel';
  g.lineCap = 'square';
  g.strokeStyle = ink;
  for (const char of word.toUpperCase()) {
    const data = glyphs[char];
    if (data) {
      if (!paths.has(char)) paths.set(char, new Path2D(data));
      g.stroke(paths.get(char)!);
    }
    g.translate(char === ' ' ? 4.8 : char === 'I' ? 3.6 : char === 'M' || char === 'W' ? 10.2 : 9.3, 0);
  }
  g.restore();
}
function words(g: Pen, text: string, x: number, y: number, width: number, lineHeight: number) {
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? line + ' ' + word : word;
    if (line && g.measureText(candidate).width > width) {
      g.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else line = candidate;
  }
  g.fillText(line, x, y);
}

// A tapered tube sampled in polar slices. Rotating and shearing each depth slice
// produces the bent wire lattice around the lens and parallax as the camera advances.
function tunnel(g: Pen, w: number, h: number, cx: number, cy: number, time: number, travel: number) {
  const radius = Math.hypot(w, h) * 1.08;
  const light = g.createRadialGradient(cx, cy, 1, cx, cy, radius * 0.82);
  light.addColorStop(0, '#18430d');
  light.addColorStop(0.34, '#0b270c');
  light.addColorStop(0.78, '#021005');
  light.addColorStop(1, '#010603');
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);
  const spokes = 54,
    layers = 25,
    sweep = time * 0.027 + travel * 0.73,
    drift = (time * 0.034 + travel * 1.75) % 1;
  const xs = new Float32Array((layers + 1) * spokes),
    ys = new Float32Array(xs.length);
  g.lineWidth = Math.max(0.7, w / 1500);
  for (let j = 0; j <= layers; j++) {
    const depth = (j + drift) / layers,
      r = radius * 0.052 * Math.exp(depth * 3.27);
    const ox = cx + r * 0.135 * Math.cos(depth * 4 + sweep),
      oy = cy + r * 0.11 * Math.sin(depth * 5 - sweep);
    for (let i = 0; i < spokes; i++) {
      const a = (i * tau) / spokes + sweep * 0.11 + depth * 0.87 + 0.12 * Math.sin(depth * 6 + sweep);
      const rr = r * (1 + 0.13 * Math.sin(a * 3 + depth * 5) + 0.055 * Math.cos(a * 5 - depth * 3));
      const k = j * spokes + i;
      xs[k] = ox + Math.cos(a) * rr * 1.12;
      ys[k] = oy + Math.sin(a) * rr * 0.84;
    }
  }
  g.beginPath();
  for (let j = 0; j <= layers; j++) {
    const start = j * spokes;
    g.moveTo(xs[start], ys[start]);
    for (let i = 1; i < spokes; i++) g.lineTo(xs[start + i], ys[start + i]);
    g.closePath();
  }
  for (let i = 0; i < spokes; i++) {
    g.moveTo(xs[i], ys[i]);
    for (let j = 1; j <= layers; j++) {
      const k = j * spokes + i;
      g.lineTo(xs[k], ys[k]);
    }
  }
  g.strokeStyle = 'rgba(97,170,51,.24)';
  g.stroke();
  g.beginPath();
  for (let j = 3; j < layers; j++) {
    for (let i = j % 2; i < spokes; i += 2) {
      const a = j * spokes + i,
        b = (j + 1) * spokes + ((i + 1) % spokes);
      g.moveTo(xs[a], ys[a]);
      g.lineTo(xs[b], ys[b]);
    }
  }
  g.strokeStyle = 'rgba(86,157,51,.13)';
  g.stroke();
}
function drawLens(g: Pen, art: BroadcastArt, t: number, x: number, y: number, r: number) {
  const tile = 384,
    frame = ((Math.floor(t * 7) % 32) + 32) % 32;
  g.drawImage(
    art.lens,
    (frame % 8) * tile,
    Math.floor(frame / 8) * tile,
    tile,
    tile,
    x - r,
    y - r,
    r * 2,
    r * 2,
  );
}
function arc(
  g: Pen,
  x: number,
  y: number,
  r: number,
  start: number,
  end: number,
  width: number,
  color: string,
) {
  g.lineWidth = width;
  g.strokeStyle = color;
  g.beginPath();
  g.arc(x, y, r, start, end);
  g.stroke();
}
const mark = 'M-49 -20H-32L-29 5L-15 -20H1L3 5L17 -20H34L9 24H-7L-9 -2L-23 24H-39Z';
let stamp: Path2D | undefined;
function core(
  g: Pen,
  art: BroadcastArt,
  x: number,
  y: number,
  r: number,
  time: number,
  menu: number,
  station: number,
  travel: number,
) {
  const spin = time * 0.07 + travel * 1.4;
  const halo = g.createRadialGradient(x, y, r * 0.48, x, y, r * 1.31);
  halo.addColorStop(0, 'rgba(118,255,13,.27)');
  halo.addColorStop(0.65, 'rgba(64,169,11,.14)');
  halo.addColorStop(1, 'rgba(14,75,7,0)');
  g.fillStyle = halo;
  g.fillRect(x - r * 1.31, y - r * 1.31, r * 2.62, r * 2.62);
  arc(g, x, y, r * 1.075, 0, tau, r * 0.093, '#041506');
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4 + spin;
    arc(g, x, y, r * 1.072, a, a + 1.29, r * 0.061, i % 2 ? '#193b12' : '#275318');
    arc(g, x, y, r * 1.104, a + 0.025, a + 0.72, r * 0.005, '#66883a');
  }
  for (let i = 0; i < 56; i++) {
    const a = (i * tau) / 56 - spin * 0.3;
    arc(
      g,
      x,
      y,
      r * 1.16,
      a,
      a + 0.012,
      i % 4 === 0 ? r * 0.034 : r * 0.013,
      i % 4 === 0 ? '#63863c' : '#39552c',
    );
  }
  drawLens(g, art, time, x, y, r);
  g.save();
  g.translate(x, y);
  g.scale(r / 100, r / 100);
  stamp ??= new Path2D(mark);
  g.globalAlpha = 1 - menu;
  g.save();
  g.translate(2, 2);
  g.fillStyle = '#c1f54a';
  g.fill(stamp);
  g.restore();
  g.fillStyle = '#245207';
  g.fill(stamp);
  g.globalAlpha = 1;
  for (let i = 0; i < stations.length; i++) {
    const strength = Math.max(0, 1 - Math.abs(station - i)) * menu;
    if (strength <= 0) continue;
    g.save();
    g.globalAlpha = strength;
    g.imageSmoothingEnabled = false;
    const bob = Math.sin(time * 2.3 + i) * 1.55;
    const build = ease(0.18, 0.32, travel) * ease(0.02, 0.88, strength);
    const spriteHeight = Math.round(88 * build);
    if (spriteHeight > 0) {
      const tall = 106 + (i === 0 ? Math.sin(time * 2.4) * 2 : 0);
      const showHeight = (tall * spriteHeight) / 88;
      g.drawImage(
        art.cast,
        86 * i,
        88 - spriteHeight,
        86,
        spriteHeight,
        -52,
        51 + bob - showHeight,
        104,
        showHeight,
      );
    }
    if (i === 1) {
      const k = (time * 0.6) % 1;
      g.strokeStyle = '#326516';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-40, 59);
      g.bezierCurveTo(-12, 68, 22, 52, 40, 58);
      g.stroke();
      g.fillStyle = '#d2ff95';
      g.fillRect(-40 + 80 * k, 57 + 2 * Math.sin(k * tau), 3, 2);
    }
    if (i === 2) {
      g.fillStyle = '#e2f4ae';
      g.fillRect(23, -50, 30, 13);
      g.fillRect(25, -38, 4, 4);
      g.fillStyle = '#1c310e';
      g.font = 'bold 9px monospace';
      g.fillText('HEY!', 26, -40);
    }
    g.restore();
  }
  g.restore();
}
function railPath(x: number, y: number, w: number, h: number) {
  const p = new Path2D();
  p.moveTo(x, y + h * 0.26);
  p.lineTo(x + 9, y + 6);
  p.lineTo(x + 31, y + 6);
  p.lineTo(x + 37, y);
  p.lineTo(x + w - 11, y);
  p.lineTo(x + w, y + 10);
  p.lineTo(x + w, y + h - 8);
  p.lineTo(x + w - 8, y + h);
  p.lineTo(x + 22, y + h);
  p.lineTo(x + 16, y + h - 5);
  p.lineTo(x + 4, y + h - 5);
  p.lineTo(x, y + h - 10);
  p.closePath();
  return p;
}
function controls(
  g: Pen,
  l: DashboardLayout,
  art: BroadcastArt,
  t: number,
  station: number,
  opacity: number,
) {
  if (opacity <= 0) return;
  const { rail, portrait } = l;
  g.save();
  g.globalAlpha = opacity;
  lettering(g, 'BUDDY SETUP', rail.x + 2, rail.y - (portrait ? 28 : 49), portrait ? 11 : 16, '#b6da85');
  for (let i = 0; i < stations.length; i++) {
    const y = rail.y + i * rail.pitch,
      cy = y + rail.h / 2,
      orbX = rail.x - (portrait ? 32 : 41);
    const power = 1 - ease(0, 1, Math.abs(station - i));
    const face = railPath(rail.x, y, rail.w, rail.h);
    g.lineWidth = 2;
    g.strokeStyle = '#416d20';
    g.beginPath();
    g.moveTo(orbX, cy);
    g.lineTo(rail.x + 5, cy);
    g.stroke();
    const glass = g.createLinearGradient(0, y, 0, y + rail.h);
    glass.addColorStop(0, 'rgba(57,112,18,.94)');
    glass.addColorStop(0.17, 'rgba(23,65,13,.87)');
    glass.addColorStop(1, 'rgba(6,29,10,.9)');
    g.fillStyle = glass;
    g.fill(face);
    g.strokeStyle = '#588928';
    g.lineWidth = 1.4;
    g.stroke(face);
    if (power > 0) {
      g.save();
      g.globalAlpha *= power;
      const active = g.createLinearGradient(0, y, 0, y + rail.h);
      active.addColorStop(0, '#e0ff80');
      active.addColorStop(0.12, '#b6ed42');
      active.addColorStop(0.62, '#91ce24');
      active.addColorStop(1, '#658f13');
      g.fillStyle = active;
      g.fill(face);
      g.strokeStyle = '#d3f86a';
      g.stroke(face);
      g.restore();
    }
    drawLens(g, art, t + 1.67 * i, orbX, cy, portrait ? 21 : 26);
    arc(g, orbX, cy, portrait ? 21 : 26, -1.24, 3.1, 2, power > 0.5 ? '#b6ed54' : '#538b27');
    const navy = power > 0.5 ? '#183408' : '#b3df72';
    lettering(g, stations[i].title, rail.x + 18, cy - (portrait ? 6 : 7), portrait ? 10.7 : 14, navy);
    const ix = rail.x + rail.w - 18;
    g.strokeStyle = navy;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(ix - 4, cy - 4);
    g.lineTo(ix, cy);
    g.lineTo(ix - 4, cy + 4);
    g.stroke();
  }
  const current = stations[Math.round(station)];
  g.globalAlpha = opacity * (1 - 0.9 * ease(0.1, 0.5, Math.abs(station - Math.round(station))));
  g.fillStyle = '#dcead2';
  g.font = (portrait ? '17px' : '18px') + ' Arial, sans-serif';
  g.textBaseline = 'alphabetic';
  words(g, current.copy, rail.x, l.detailY, rail.w - 5, portrait ? 22 : 25);
  g.globalAlpha = opacity;
  g.fillStyle = '#c6ff6b';
  g.font = 'bold ' + (portrait ? 16 : 17) + 'px Arial, sans-serif';
  g.fillText('Make your buddy', rail.x, l.linkY + 22);
  const len = g.measureText('Make your buddy').width;
  g.fillRect(rail.x, l.linkY + 27, len, 1);
  g.restore();
}
export function broadcast(
  g: Pen,
  l: DashboardLayout,
  w: number,
  h: number,
  art: BroadcastArt,
  time: number,
  travel: number,
  station: number,
) {
  const reveal = ease(0.17, 0.32, travel);
  const x = w * 0.5 * (1 - reveal) + (l.x + l.orb.x * l.scale) * reveal;
  const y = h * 0.48 * (1 - reveal) + (l.y + l.orb.y * l.scale) * reveal;
  const radius = Math.min(w * 0.3, h * 0.365) * (1 - reveal) + l.orb.r * l.scale * reveal;
  tunnel(g, w, h, x, y, time, travel);
  core(g, art, x, y, radius, time, reveal, station, travel);
  g.save();
  g.translate(l.x, l.y);
  g.scale(l.scale, l.scale);
  controls(g, l, art, time, station, ease(0.23, 0.328, travel));
  if (reveal > 0.02) {
    g.globalAlpha = reveal;
    lettering(
      g,
      stations[Math.round(station)].channel,
      l.portrait ? 23 : 36,
      l.portrait ? 22 : 31,
      l.portrait ? 12 : 16,
      '#bee58c',
    );
  }
  g.restore();
  // Fine phosphor lines stay in the signal as the bezel travels past the eye.
  g.fillStyle = 'rgba(0,17,3,.082)';
  const gap = Math.max(3, h / 220);
  for (let yy = 0.5; yy < h; yy += gap) g.fillRect(0, yy, w, Math.min(1.2, gap * 0.3));
}
