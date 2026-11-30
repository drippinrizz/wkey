// The signal is drawn on a 256 × 184 raster before projection onto the tube.
export const signalWidth = 256;
export const signalHeight = 184;
export const channelCodes = ['CH 03', 'CH 04', 'AUX 2'] as const;
const glyphs: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 19, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '2': [14, 17, 1, 2, 4, 8, 31],
  '3': [30, 1, 1, 14, 1, 1, 30],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '.': [0, 0, 0, 0, 0, 0, 4],
};
type Pen = CanvasRenderingContext2D;
function letters(g: Pen, word: string, x: number, y: number, size: number, ink: string, slant = false) {
  g.fillStyle = ink;
  for (const ch of word) {
    glyphs[ch]?.forEach((bits, row) => {
      const offset = slant ? Math.floor(((6 - row) * size) / 4) : 0;
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) g.fillRect(x + col * size + offset, y + row * size, size, size);
      }
    });
    x += 6 * size;
  }
}
const themes = [
  {
    sky: '#171729',
    trace: '#414061',
    field: '#252534',
    bright: '#d9ff85',
    mid: '#788152',
    title: ['MAKE A', 'BUDDY'],
    footer: 'BODY + COLOR + PERSONALITY',
  },
  {
    sky: '#102026',
    trace: '#2e5860',
    field: '#152b30',
    bright: '#a0eee2',
    mid: '#507772',
    title: ['PASTE', 'LINK'],
    footer: 'PASTE URL INTO OBS BROWSER SOURCE',
  },
  {
    sky: '#281c28',
    trace: '#624457',
    field: '#33222e',
    bright: '#ffd89c',
    mid: '#916843',
    title: ['GO', 'LIVE'],
    footer: 'YOUR BUDDY ANSWERS CHAT',
  },
];
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const tau = Math.PI * 2;
function line(g: Pen, x: number, y: number, xx: number, yy: number, color: string) {
  g.fillStyle = color;
  const count = Math.max(Math.abs(xx - x), Math.abs(yy - y), 1);
  for (let i = 0; i <= count; i++)
    g.fillRect(Math.round(x + ((xx - x) * i) / count), Math.round(y + ((yy - y) * i) / count), 1, 1);
}
function ellipse(g: Pen, x: number, y: number, rx: number, ry: number, color: string) {
  g.strokeStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, tau);
  g.stroke();
}
function field(g: Pen, channel: number, t: number) {
  const theme = themes[channel];
  g.fillStyle = theme.sky;
  g.fillRect(0, 0, signalWidth, signalHeight);
  // Sample a travelling contour field in the same cadence as the club's W mark.
  for (let i = 0; i < 12; i++) {
    const base = 23 + i * 8;
    g.strokeStyle = i % 3 === 0 ? theme.trace : theme.field;
    g.beginPath();
    for (let x = -4; x < 260; x += 3) {
      const y = base + 12 * Math.sin(x * 0.025 + i * 0.13 + t * 0.16) + 7 * Math.sin(x * 0.043 - i * 0.12);
      if (x === -4) g.moveTo(x, Math.round(y));
      else g.lineTo(x, Math.round(y));
    }
    g.stroke();
  }
}
function buildSlime(g: Pen, t: number) {
  for (let i = 0; i < 4; i++)
    ellipse(g, 181, 135 + i * 2, 51 - i * 2, 8 - i * 0.7, i === 0 ? '#a0b25b' : '#494e41');
  const progress = clamp((t - 0.45) / 1.8);
  if (progress > 0 && progress < 1) {
    const y = 134 - progress * 87;
    ellipse(g, 181, y, 43, 4, '#bfd282');
    for (let i = 0; i < 7; i++) {
      const x = 146 + ((i * 31 + Math.floor(t * 14)) % 71);
      g.fillStyle = '#d9ff85';
      g.fillRect(x, Math.round(y - (i % 3) * 2), 2, 1);
    }
  }
}
function patchCord(g: Pen, t: number) {
  const progress = clamp((t - 0.7) / 1.65);
  letters(g, 'URL', 21, 122, 1, '#b0d3c9');
  letters(g, 'OBS', 124, 122, 1, '#b0d3c9');
  for (const [x, y] of [
    [29, 137],
    [132, 137],
  ])
    ellipse(g, x, y, 5, 4, '#92bdac');
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i <= Math.round(120 * progress); i++) {
    const u = i / 120,
      x = 29 + 103 * u,
      y = 137 + 7 * Math.sin(tau * u) * Math.sin(Math.PI * u);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokeStyle = '#76a8a1';
  g.stroke();
  g.lineWidth = 1;
  if (progress === 1)
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.28 + i / 3) % 1,
        x = 29 + 103 * u,
        y = 137 + 7 * Math.sin(tau * u) * Math.sin(Math.PI * u);
      g.fillStyle = '#d7ffd0';
      g.fillRect(Math.round(x), Math.round(y) - 1, 4, 2);
    }
}
function onAir(g: Pen, t: number) {
  for (let i = 0; i < 26; i++) {
    const height = Math.round(
      (2 + Math.abs(Math.sin(t * 3 + i * 0.66) * Math.cos(t * 0.9 - i * 0.17)) * 11) * clamp(t),
    );
    g.fillStyle = i % 4 === 0 ? '#cd9871' : '#815c59';
    g.fillRect(23 + i * 4, 140 - height, 2, height);
  }
  if (t > 2.2) {
    const lineWidth = Math.round(40 * clamp((t - 2.2) * 4));
    g.fillStyle = '#f4debc';
    g.fillRect(195, 43, lineWidth, 17);
    if (lineWidth === 40) {
      g.fillRect(197, 60, 5, 3);
      g.fillRect(197, 63, 2, 2);
      letters(g, 'HEY!', 201, 48, 1, '#442d39');
    }
  }
}
function tuning(g: Pen, t: number) {
  const tick = Math.floor(t * 16);
  g.fillStyle = '#0c1214';
  g.fillRect(0, 0, 256, 184);
  let seed = 4831 + tick;
  for (let i = 0; i < 630; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const x = seed % 256,
      y = (seed >>> 8) % 184;
    g.fillStyle = i % 8 === 0 ? '#43504d' : '#252f30';
    g.fillRect(x, y, 1 + ((seed >>> 20) % 9), 1);
  }
  g.fillStyle = '#323f3a';
  g.fillRect(0, (tick * 31) % 184, 256, 3);
}
export function drawProgram(g: Pen, cast: HTMLImageElement, channel: number, elapsed: number) {
  g.imageSmoothingEnabled = false;
  if (elapsed < 0.28) {
    tuning(g, elapsed);
    return;
  }
  const t = elapsed - 0.28,
    theme = themes[channel];
  field(g, channel, t);
  letters(g, channelCodes[channel], 17, 16, 2, '#cbff83');
  const spriteReveal = clamp((t - 0.42) / (channel === 0 ? 1.8 : 0.83));
  const height = Math.round((channel === 0 ? 84 : 89) + (channel === 0 ? 2.5 * Math.sin(t * 3.4) : 0));
  const width = Math.round(channel === 0 ? 91 - (height - 84) * 0.55 : 86);
  const base = channel === 2 ? 136 - Math.round(1.5 * Math.sin(t * 3.6)) : 135;
  if (channel === 0) buildSlime(g, t);
  if (channel === 1) patchCord(g, t);
  if (spriteReveal > 0) {
    const rows = Math.ceil(88 * spriteReveal);
    g.drawImage(
      cast,
      channel * 86,
      88 - rows,
      86,
      rows,
      Math.round(183 - width / 2),
      base - Math.round((height * rows) / 88),
      width,
      Math.round((height * rows) / 88),
    );
  }
  if (channel === 2) onAir(g, t);
  const size = channel === 2 ? 4 : 3;
  theme.title.forEach((word, i) => {
    const y = 56 + i * (size * 7 + 6),
      sweep = clamp((t - 0.12 - i * 0.35) / 0.65);
    // Reveal one band of pixel rows at a time, with a two-pixel printed extrusion.
    g.save();
    g.beginPath();
    g.rect(13, y - 1, 135, Math.round((size * 7 + 4) * sweep));
    g.clip();
    letters(g, word, 19, y + 2, size, theme.mid, true);
    letters(g, word, 17, y, size, '#fff1d7', true);
    g.restore();
  });
  g.fillStyle = theme.sky;
  g.fillRect(0, 150, 256, 34);
  line(g, 17, 151, 239, 151, theme.mid);
  const length = Math.floor(clamp((t - 0.85) / 1.55) * theme.footer.length);
  letters(g, theme.footer.slice(0, length), 20, 161, 1, theme.bright);
  if (length < theme.footer.length) {
    g.fillStyle = theme.bright;
    g.fillRect(20 + length * 6, 168, 5, 1);
  }
}
