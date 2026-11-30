import { ease, stations, type DashboardLayout } from './crt-layout';
import { LINE, rows, VB_H, VB_W } from '../brand/drip-geometry';

type Pen = CanvasRenderingContext2D;
export type BroadcastArt = { cast: HTMLImageElement[] };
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

const ink = '#111110',
  acid = '#C6FF3D',
  bone = '#F3F1EA';
const names = ['Toast', 'Slime', 'Wireclip', 'Paper Bag'];
let contours: Path2D | undefined, bank: Path2D | undefined;

function field(g: Pen, w: number, h: number, l: DashboardLayout, reveal: number, time: number) {
  if (!contours) {
    const line = new Path2D(LINE);
    contours = new Path2D();
    for (const y of rows)
      if (y >= -160 && y <= VB_H + 40) contours.addPath(line, new DOMMatrix().translate(0, y));
    bank = new Path2D(LINE + ' L' + VB_W + ',4000 L0,4000 Z');
  }
  // Both sides carry the same phase and 40-unit row spacing as the hero SVG.
  const drift = ((time * 520) / 30) % 40;
  function flow(color: string) {
    g.save();
    g.scale(w / VB_W, h / VB_H);
    g.translate(0, drift);
    g.strokeStyle = color;
    g.lineWidth = 1.6;
    g.stroke(contours!);
    g.restore();
  }
  g.fillStyle = ink;
  g.fillRect(0, 0, w, h);
  flow(l.portrait ? 'rgba(198,255,61,.075)' : 'rgba(198,255,61,.125)');
  // Turn one copy of the same curve into the open edge of the acid field.
  // It extends off-screen on both axes, so the character always has a ground.
  const shape = new Path2D();
  const driftEdge = 1.6 * Math.sin(time * 0.6);
  const edge = l.portrait
    ? h * 1.25 * (1 - reveal) + (l.y + l.fieldEdge * l.scale) * reveal
    : w * 1.22 * (1 - reveal) + (l.x + l.fieldEdge * l.scale) * reveal;
  const matrix = l.portrait
    ? new DOMMatrix([w / VB_W, 0, 0, (-w / VB_W) * 0.76, 0, edge + driftEdge])
    : new DOMMatrix([0, h / VB_W, (-h / VB_W) * 0.86, 0, edge + driftEdge, 0]);
  shape.addPath(bank!, matrix);
  g.save();
  g.clip(shape);
  g.fillStyle = acid;
  g.fillRect(0, 0, w, h);
  flow('rgba(17,17,16,.21)');
  g.restore();
}
function performer(
  g: Pen,
  art: BroadcastArt,
  index: number,
  x: number,
  y: number,
  height: number,
  time: number,
) {
  const image = art.cast[index];
  const cw = image.naturalWidth / 4,
    ch = image.naturalHeight / 4;
  // Each sheet is a framed 4x4 performance from the original rig. Ping-pong the
  // poses so a hand, wire or plume never jumps from the last pose to the first.
  const tick = Math.floor(time * [7, 10, 8, 7][index]) % 30,
    frame = tick <= 15 ? tick : 30 - tick;
  const width = (height * cw) / ch;
  const foot = y + height * 0.5;
  const shadowWidth = width * [0.32, 0.44, 0.22, 0.34][index];
  g.save();
  g.translate(x, foot - 1);
  g.scale(1, 0.105);
  const shadow = g.createRadialGradient(0, 0, 0, 0, 0, shadowWidth);
  shadow.addColorStop(0, 'rgba(17,17,16,.35)');
  shadow.addColorStop(1, 'rgba(17,17,16,0)');
  g.fillStyle = shadow;
  g.fillRect(-shadowWidth, -shadowWidth, 2 * shadowWidth, 2 * shadowWidth);
  g.restore();
  g.imageSmoothingEnabled = true;
  g.drawImage(
    image,
    (frame % 4) * cw,
    Math.floor(frame / 4) * ch,
    cw,
    ch,
    x - width / 2,
    y - height / 2,
    width,
    height,
  );
}
function cut(
  g: Pen,
  art: BroadcastArt,
  x: number,
  y: number,
  height: number,
  time: number,
  position: number,
) {
  const from = Math.floor(position),
    mix = position - from;
  if (mix < 0.001 || from === 3) {
    performer(g, art, from, x, y, height, time);
    return;
  }
  // A horizontal wipe keeps both performances opaque while the tuner moves.
  const pad = height * 0.8,
    seam = x - pad + 2 * pad * mix;
  g.save();
  g.beginPath();
  g.rect(seam, y - height, x + pad - seam, 2 * height);
  g.clip();
  performer(g, art, from, x + height * 0.16 * mix, y, height, time);
  g.restore();
  g.save();
  g.beginPath();
  g.rect(x - pad, y - height, seam - (x - pad), 2 * height);
  g.clip();
  performer(g, art, from + 1, x - height * 0.16 * (1 - mix), y, height, time);
  g.restore();
}
function focusStrip(g: Pen, x: number, y: number, w: number, h: number) {
  const cut = 9;
  g.beginPath();
  g.moveTo(x + cut, y);
  g.lineTo(x + w, y);
  g.lineTo(x + w, y + h - cut);
  g.lineTo(x + w - cut, y + h);
  g.lineTo(x, y + h);
  g.lineTo(x, y + cut);
  g.closePath();
  g.fillStyle = acid;
  g.fill();
  g.fillStyle = 'rgba(243,241,234,.54)';
  g.fillRect(x + cut, y + 1, w - cut - 2, 1);
  g.fillStyle = 'rgba(17,17,16,.34)';
  g.fillRect(x + cut, y + h - 3, w - cut * 2, 2);
}
function menu(g: Pen, l: DashboardLayout, station: number, amount: number) {
  if (!amount) return;
  const { menu: m, portrait } = l;
  g.save();
  g.globalAlpha = amount;
  const titleHeight = portrait ? 16 : 23;
  lettering(g, 'BUDDY SETUP', m.x, m.y - (portrait ? 43 : 54), titleHeight, bone);
  if (!portrait) {
    g.fillStyle = 'rgba(243,241,234,.22)';
    for (let i = 0; i < stations.length; i++) g.fillRect(m.x, m.y + i * m.pitch - 2, m.w, 1);
  }
  const cursor = m.y + station * m.pitch;
  focusStrip(g, m.x, cursor, m.w, m.h);
  function labels(color: string) {
    for (let i = 0; i < stations.length; i++) {
      const cy = m.y + i * m.pitch + m.h / 2;
      lettering(g, stations[i].channel, m.x + (portrait ? 15 : 12), cy - 3.9, portrait ? 6.7 : 8, color);
      const capHeight = portrait ? 11.8 : 15;
      lettering(g, stations[i].title, m.x + (portrait ? 73 : 83), cy - capHeight / 2, capHeight, color);
    }
  }
  labels(bone);
  // Composite the dark lettering precisely where the moving selector crosses a row.
  g.save();
  g.beginPath();
  g.rect(m.x, cursor, m.w, m.h);
  g.clip();
  labels(ink);
  g.restore();
  if (!portrait) {
    const notchX = m.x + m.w - 20,
      notchY = cursor + m.h / 2;
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(notchX - 4, notchY - 4);
    g.lineTo(notchX, notchY);
    g.lineTo(notchX - 4, notchY + 4);
    g.stroke();
  }
  const active = Math.round(station);
  g.globalAlpha = amount * (1 - 0.85 * ease(0.1, 0.5, Math.abs(station - active)));
  g.fillStyle = bone;
  g.font = (portrait ? '17px' : '18px') + ' Arial, sans-serif';
  words(g, stations[active].copy, m.x, l.detailY, m.w - 8, 26);
  g.globalAlpha = amount;
  g.font = 'bold ' + (portrait ? 16 : 17) + 'px Arial, sans-serif';
  g.fillStyle = acid;
  g.fillText('Make your buddy', m.x, l.linkY + 20);
  g.fillRect(m.x, l.linkY + 25, g.measureText('Make your buddy').width, 1);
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
  const reveal = ease(0.16, 0.32, travel);
  field(g, w, h, l, reveal, time);
  const cx = w * 0.5 * (1 - reveal) + (l.x + l.performer.x * l.scale) * reveal;
  const cy = h * 0.5 * (1 - reveal) + (l.y + l.performer.y * l.scale) * reveal;
  const height = Math.min(w * 0.57, h * 0.72) * (1 - reveal) + l.performer.h * l.scale * reveal;
  const position = reveal + station;
  cut(g, art, cx, cy, height, time, position);
  g.save();
  g.translate(l.x, l.y);
  g.scale(l.scale, l.scale);
  lettering(g, 'WKEYCLUB', l.portrait ? l.menu.x : 37, l.portrait ? 22 : 37, l.portrait ? 9 : 11, ink);
  if (reveal > 0.01) {
    g.globalAlpha = reveal * (1 - ease(0.1, 0.49, Math.abs(position - Math.round(position))));
    g.fillStyle = ink;
    g.font = 'bold ' + (l.portrait ? 15 : 19) + 'px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(
      names[Math.round(position)],
      l.performer.x,
      l.performer.y + l.performer.h / 2 + (l.portrait ? 16 : 35),
    );
    g.textAlign = 'left';
    g.globalAlpha = 1;
  }
  menu(g, l, station, ease(0.23, 0.328, travel));
  g.restore();
  // Light CRT raster, confined to the glass; the cast keeps its original colors.
  g.fillStyle = 'rgba(17,17,16,.05)';
  const gap = Math.max(3, h / 220);
  for (let y = 0.5; y < h; y += gap) g.fillRect(0, y, w, Math.min(1.1, gap * 0.3));
}
