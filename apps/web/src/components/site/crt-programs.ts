import { ease, stations, type DashboardLayout } from './crt-layout';
import { drawLegend } from './crt-legend';

type Pen = CanvasRenderingContext2D;
export type BroadcastArt = { cast: HTMLImageElement };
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

// A sync waveform sweeps the glass horizontally. Its vertical deflection is concentrated
// around the projected legend, like a distorted raster on an analogue receiver.
function raster(g: Pen, w: number, h: number, cx: number, cy: number, r: number, t: number, p: number) {
  g.fillStyle = '#090b10';
  g.fillRect(0, 0, w, h);
  const tint = g.createRadialGradient(cx, cy, r * 0.04, cx, cy, r * 2.16);
  tint.addColorStop(0, '#304638');
  tint.addColorStop(0.3, '#1e312b');
  tint.addColorStop(0.63, '#201f31');
  tint.addColorStop(1, 'rgba(24,20,41,0)');
  g.fillStyle = tint;
  g.fillRect(0, 0, w, h);
  const waves = 37,
    dx = w / 88;
  g.lineWidth = Math.max(0.7, w / 1500);
  for (let i = 0; i < waves; i++) {
    const band = i / (waves - 1),
      yy = h * (0.06 + band * 0.94);
    const pass = (yy - cy) / r;
    g.beginPath();
    for (let k = 0; k <= 88; k++) {
      const x = k * dx,
        u = (x - cx) / r;
      const decay = Math.exp(-0.76 * u * u - 0.64 * pass * pass);
      const y =
        yy +
        decay *
          r *
          (0.18 * Math.sin(4 * u + pass * 2.9 + t * 0.37 + p * 3) +
            0.065 * Math.sin(6.2 * u - 3.8 * pass - t * 0.42));
      if (!k) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = i % 6 === 0 ? 'rgba(145,179,151,.17)' : 'rgba(111,132,151,.095)';
    g.stroke();
  }
}
function transmission(
  g: Pen,
  art: BroadcastArt,
  cx: number,
  cy: number,
  r: number,
  time: number,
  reveal: number,
  station: number,
) {
  for (let i = 0; i < stations.length; i++) {
    const amount = Math.max(0, 1 - Math.abs(station - i)) * reveal;
    if (amount <= 0.01) continue;
    const bob = Math.sin(time * 2 + i) * r * 0.008;
    const height = r * (i === 0 ? 0.99 : 1.13),
      width = (height * 86) / 88;
    const x = cx - width * 0.5 - r * 0.025,
      y = cy + r * 0.41 + bob;
    const rows = Math.round(88 * ease(0.02, 0.92, amount));
    if (!rows) continue;
    g.save();
    g.globalAlpha = amount;
    const shadow = g.createRadialGradient(cx, y + 2, 1, cx, y + 2, r * 0.63);
    shadow.addColorStop(0, 'rgba(4,9,10,.80)');
    shadow.addColorStop(1, 'rgba(4,9,10,0)');
    g.save();
    g.translate(cx, y + 2);
    g.scale(1, 0.135);
    g.translate(-cx, -y - 2);
    g.fillStyle = shadow;
    g.fillRect(cx - r * 0.64, y - r * 0.64, r * 1.28, r * 1.28);
    g.restore();
    g.imageSmoothingEnabled = false;
    g.drawImage(
      art.cast,
      i * 86,
      88 - rows,
      86,
      rows,
      x,
      y - (height * rows) / 88,
      width,
      (height * rows) / 88,
    );
    if (rows < 88) {
      g.fillStyle = '#d1ff8e';
      g.fillRect(x, y - (height * rows) / 88, width, 1.5);
    }
    if (i === 2 && rows > 76) {
      const unit = r / 170;
      g.save();
      g.translate(cx + r * 0.13, cy - r * 0.48);
      g.scale(unit, unit);
      g.fillStyle = '#efeacf';
      g.fillRect(0, 0, 50, 21);
      g.fillRect(4, 20, 6, 5);
      g.fillStyle = '#241f2b';
      g.font = 'bold 13px monospace';
      g.fillText('HEY!', 8, 15);
      g.restore();
    }
    g.restore();
  }
}
const titles = [
  ['MAKE YOUR', 'BUDDY'],
  ['PASTE THE', 'OBS LINK'],
  ['GO', 'LIVE'],
];
function tuner(g: Pen, l: DashboardLayout, station: number) {
  const { dial, portrait } = l;
  const band = g.createLinearGradient(0, dial.y - 4, 0, dial.y + 26);
  band.addColorStop(0, 'rgba(106,126,118,.18)');
  band.addColorStop(0.2, 'rgba(39,44,47,.9)');
  band.addColorStop(0.9, 'rgba(16,17,22,.94)');
  band.addColorStop(1, 'rgba(93,83,105,.5)');
  g.fillStyle = band;
  g.fillRect(dial.x, dial.y, dial.w, 25);
  g.fillStyle = '#758279';
  g.fillRect(dial.x, dial.y, dial.w, 1);
  const count = portrait ? 60 : 120;
  for (let i = 0; i <= count; i++) {
    const mx = dial.x + (dial.w * i) / count,
      h = i % 10 === 0 ? 17 : i % 5 === 0 ? 11 : 5;
    g.fillStyle = i % 5 === 0 ? '#8da29a' : '#60766b';
    g.fillRect(mx, dial.y + 1, 1, h);
  }
  const needle = dial.x + (dial.w * (station + 0.5)) / 3;
  const flare = g.createLinearGradient(needle - 17, 0, needle + 17, 0);
  flare.addColorStop(0, 'rgba(231,167,104,0)');
  flare.addColorStop(0.5, 'rgba(242,164,99,.31)');
  flare.addColorStop(1, 'rgba(231,167,104,0)');
  g.fillStyle = flare;
  g.fillRect(needle - 17, dial.y - 5, 34, 32);
  g.fillStyle = '#ffc789';
  g.fillRect(needle - 1, dial.y - 7, 2, 35);
  g.beginPath();
  g.moveTo(needle - 5, dial.y - 7);
  g.lineTo(needle + 5, dial.y - 7);
  g.lineTo(needle, dial.y - 1);
  g.closePath();
  g.fill();
  for (let i = 0; i < 3; i++) {
    const center = dial.x + (dial.w * (i + 0.5)) / 3;
    lettering(
      g,
      stations[i].channel,
      center - (portrait ? 22 : 29),
      dial.y + 37,
      portrait ? 8.1 : 10.6,
      Math.round(station) === i ? '#f1ffe1' : '#9ca9a4',
    );
  }
}
function deck(g: Pen, l: DashboardLayout, station: number, reveal: number) {
  if (!reveal) return;
  g.save();
  g.globalAlpha = reveal;
  const { portrait, textX, titleY } = l;
  lettering(g, 'WKEYCLUB', textX, portrait ? 17 : 42, portrait ? 10 : 13, '#c9ef9e');
  g.fillStyle = '#abbdaf';
  g.font = (portrait ? '13px' : '15px') + ' Arial, sans-serif';
  g.textAlign = 'right';
  g.fillText('Buddy setup', l.width - textX, portrait ? 28 : 54);
  g.textAlign = 'left';
  const i = Math.round(station),
    power = 1 - 0.85 * ease(0.08, 0.5, Math.abs(station - i));
  g.globalAlpha *= power;
  const letterH = portrait ? 24 : 29,
    gap = portrait ? 36 : 44;
  titles[i].forEach((word, row) =>
    lettering(g, word, textX, titleY + gap * row, letterH, row ? '#c6ff6c' : '#f2eee2'),
  );
  g.fillStyle = '#d5dcd5';
  g.font = (portrait ? '17px' : '18px') + ' Arial, sans-serif';
  words(g, stations[i].copy, textX, l.detailY, l.copyWidth, portrait ? 23 : 26);
  g.globalAlpha = reveal;
  g.fillStyle = '#cdfb9b';
  g.font = 'bold ' + (portrait ? 16 : 17) + 'px Arial, sans-serif';
  g.fillText('Make your buddy', textX, l.linkY + 22);
  g.fillRect(textX, l.linkY + 27, g.measureText('Make your buddy').width, 1);
  tuner(g, l, station);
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
  const x = w * 0.5 * (1 - reveal) + (l.x + l.display.x * l.scale) * reveal;
  const y = h * 0.5 * (1 - reveal) + (l.y + l.display.y * l.scale) * reveal;
  const r = Math.min(w * 0.32, h * 0.43) * (1 - reveal) + l.display.r * l.scale * reveal;
  raster(g, w, h, x, y, r, time, travel);
  drawLegend(g, x, y, r, time, station, travel);
  transmission(g, art, x, y, r, time, reveal, station);
  g.save();
  g.translate(l.x, l.y);
  g.scale(l.scale, l.scale);
  deck(g, l, station, ease(0.23, 0.328, travel));
  g.restore();
  g.fillStyle = 'rgba(0,8,12,.075)';
  const gap = Math.max(3, h / 225);
  for (let yy = 0.5; yy < h; yy += gap) g.fillRect(0, yy, w, Math.min(1.1, gap * 0.29));
}
