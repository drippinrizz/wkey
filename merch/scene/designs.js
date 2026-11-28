// Product layouts. Sizes are print pixels at 300 DPI unless noted.
import { paintScene, renderKeycap, PALETTES, canvas } from '/scene/scene.js';

const INK = '#123c45';     // deep teal from the sky, for light garments
const CREAM = '#F3EEDF';
const GOLD = '#F2C14E';

function arch(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
  ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w, y + h); ctx.closePath();
}
function circle(ctx, x, y, w) { ctx.beginPath(); ctx.arc(x + w / 2, y + w / 2, w / 2, 0, Math.PI * 2); }

// Paint a scene into a shape. shape(ctx, x, y, w, h) builds the path.
function sceneIn(ctx, shape, x, y, w, h, opts) {
  const c = canvas(w, h);
  paintScene(c.getContext('2d'), w, h, opts);
  ctx.save(); shape(ctx, x, y, w, h); ctx.clip(); ctx.drawImage(c, x, y); ctx.restore();
}

function text(ctx, str, x, y, { font, color, spacing = 0, align = 'center', shadow }) {
  ctx.save();
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = `${spacing}px`;
  if (shadow) { ctx.shadowColor = shadow[0]; ctx.shadowBlur = shadow[1]; ctx.shadowOffsetY = shadow[2] ?? 0; }
  // letterSpacing adds trailing space after the last glyph; nudge centered text back
  const nudge = align === 'center' ? spacing / 2 : 0;
  ctx.fillText(str, x + nudge, y);
  ctx.restore();
}

// Keycap with a soft halo and short rays, on transparent ground.
function glowKey(ctx, cx, cy, size, palName = 'day', { rays = true } = {}) {
  const pal = PALETTES[palName];
  const R = size * 0.92;
  const g = ctx.createRadialGradient(cx, cy, size * 0.15, cx, cy, R);
  g.addColorStop(0, pal.sun + 'ff'); g.addColorStop(0.4, pal.glow + 'b0'); g.addColorStop(1, pal.glow + '00');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
  if (rays) {
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const len = R * (i % 2 ? 0.8 : 1.0), wd = i % 2 ? 0.01 : 0.016;
      const rg = ctx.createRadialGradient(cx, cy, size * 0.3, cx, cy, len);
      rg.addColorStop(0, `rgba(${pal.ray},0.5)`); rg.addColorStop(1, `rgba(${pal.ray},0)`);
      ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - wd) * len, cy + Math.sin(a - wd) * len);
      ctx.lineTo(cx + Math.cos(a + wd) * len, cy + Math.sin(a + wd) * len);
      ctx.closePath(); ctx.fill();
    }
  }
  const px = Math.min(2400, Math.round(size));
  const key = renderKeycap(px, pal);
  ctx.save(); ctx.filter = `blur(${size * 0.02}px) brightness(1.6)`; ctx.globalAlpha = 0.6;
  ctx.drawImage(key, cx - size / 2, cy - size / 2, size, size); ctx.restore();
  ctx.drawImage(key, cx - size / 2, cy - size / 2, size, size);
}

const CLOUDS_LOW = {
  clouds: [[-0.1, 0.97, 0.6, 0.22], [0.58, 0.99, 0.6, 0.2]],
  frontClouds: [[-0.18, 1.07, 0.55, 0.19], [0.72, 1.06, 0.5, 0.18]],
};

export const DESIGNS = [
  {
    id: 'poster', name: 'Ascension Poster', w: 3600, h: 4800, opaque: true,
    product: '18 x 24 in poster (full bleed, 200 DPI)', garment: null,
    draw(ctx, w, h) {
      paintScene(ctx, w, h, { palette: 'day', keyY: 0.47, keySize: 0.44, seed: 11, specks: 320, ...CLOUDS_LOW });
      text(ctx, 'W KEY CLUB', w / 2, h * 0.115, { font: `${w * 0.105}px "Archivo Black"`, color: CREAM, spacing: w * 0.004, shadow: ['rgba(10,50,60,0.45)', w * 0.02, w * 0.004] });
      text(ctx, 'press W as many times as possible.', w / 2, h * 0.945, { font: `italic ${w * 0.062}px "Instrument Serif"`, color: INK });
    },
  },
  {
    id: 'heaven-tee', name: 'Heaven Window Tee', w: 3600, h: 4800,
    product: 'White tee, front, 12 x 16 in', garment: '#F7F6F2',
    draw(ctx, w, h) {
      const aw = w * 0.78, ah = h * 0.72, ax = (w - aw) / 2, ay = h * 0.02;
      sceneIn(ctx, arch, ax, ay, aw, ah, { palette: 'day', keyY: 0.47, keySize: 0.5, seed: 21, specks: 260, ...CLOUDS_LOW });
      ctx.save(); arch(ctx, ax, ay, aw, ah); ctx.lineWidth = w * 0.006; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
      text(ctx, 'W KEY CLUB', w / 2, ay + ah + h * 0.105, { font: `${w * 0.118}px "Archivo Black"`, color: INK, spacing: w * 0.003 });
      text(ctx, 'press W as many times as possible.', w / 2, ay + ah + h * 0.175, { font: `italic ${w * 0.058}px "Instrument Serif"`, color: INK });
    },
  },
  {
    id: 'shrine-hoodie', name: 'Shrine of the Key Hoodie', w: 3600, h: 4800,
    product: 'Black hoodie, back, 12 x 16 in (pair with Glow Key on the chest)', garment: '#16141c',
    draw(ctx, w, h) {
      const aw = w * 0.76, ah = h * 0.72, ax = (w - aw) / 2, ay = h * 0.03;
      sceneIn(ctx, arch, ax, ay, aw, ah, { palette: 'dusk', keyY: 0.47, keySize: 0.5, seed: 33, specks: 300, ...CLOUDS_LOW });
      ctx.save(); arch(ctx, ax - w * 0.018, ay - w * 0.018, aw + w * 0.036, ah + w * 0.018);
      ctx.lineWidth = w * 0.005; ctx.strokeStyle = GOLD; ctx.stroke(); ctx.restore();
      text(ctx, 'SHRINE OF THE KEY', w / 2, ay + ah + h * 0.098, { font: `${w * 0.088}px "Instrument Serif"`, color: GOLD, spacing: w * 0.012 });
      text(ctx, 'pilgrims now visit to press once and feel your energy.', w / 2, ay + ah + h * 0.15, { font: `italic ${w * 0.04}px "Instrument Serif"`, color: CREAM });
      text(ctx, '500,000 W  ·  WKEYCLUB.COM', w / 2, ay + ah + h * 0.2, { font: `700 ${w * 0.026}px "Space Mono"`, color: CREAM, spacing: w * 0.008 });
    },
  },
  {
    id: 'apotheosis-tee', name: 'Apotheosis Tee', w: 3600, h: 4800,
    product: 'Black tee, front, 12 x 16 in', garment: '#16141c',
    draw(ctx, w, h) {
      const d = w * 0.82, x = (w - d) / 2, y = h * 0.03;
      sceneIn(ctx, (c, a, b, ww) => circle(c, a, b, ww), x, y, d, d, {
        palette: 'night', keyY: 0.46, keySize: 0.46, seed: 44, specks: 260,
        clouds: [[-0.1, 0.95, 0.65, 0.24], [0.5, 0.98, 0.65, 0.22]], frontClouds: [[0.15, 1.05, 0.7, 0.2]],
      });
      ctx.save(); ctx.beginPath(); ctx.arc(w / 2, y + d / 2, d / 2 + w * 0.02, 0, 7);
      ctx.lineWidth = w * 0.004; ctx.strokeStyle = '#cbbcff'; ctx.stroke(); ctx.restore();
      text(ctx, 'Apotheosis of Dub', w / 2, y + d + h * 0.125, { font: `italic ${w * 0.13}px "Instrument Serif"`, color: CREAM });
      text(ctx, 'time unraveled. this is wmageddon.', w / 2, y + d + h * 0.18, { font: `italic ${w * 0.045}px "Instrument Serif"`, color: '#cbbcff' });
      text(ctx, '1,000,000 W  ·  WKEYCLUB.COM', w / 2, y + d + h * 0.235, { font: `700 ${w * 0.026}px "Space Mono"`, color: CREAM, spacing: w * 0.008 });
    },
  },
  {
    id: 'glow-key', name: 'Glow Key', w: 1500, h: 1500,
    product: 'Left-chest print, 3.5 in (any garment); hoodie front', garment: '#16141c',
    draw(ctx, w, h) { glowKey(ctx, w / 2, h / 2, w * 0.52); },
  },
  {
    id: 'sticker', name: 'Sky Badge Sticker', w: 1200, h: 1200,
    product: '3 in circle sticker (white ring is the cut line)', garment: null,
    draw(ctx, w, h) {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2, 0, 7); ctx.fill();
      const m = w * 0.045;
      sceneIn(ctx, (c, a, b, ww) => circle(c, a, b, ww), m, m, w - 2 * m, h - 2 * m, {
        palette: 'day', keyY: 0.45, keySize: 0.5, seed: 55, specks: 120,
        clouds: [[-0.15, 0.93, 0.7, 0.26], [0.5, 0.95, 0.7, 0.25]], frontClouds: [[0.05, 1.02, 0.9, 0.22]],
      });
    },
  },
  {
    id: 'mug', name: 'Morning W Mug', w: 2700, h: 1050, opaque: true,
    product: '11 oz ceramic mug, full wrap (9 x 3.5 in)', garment: null,
    draw(ctx, w, h) {
      paintScene(ctx, w, h, {
        palette: 'day', keyX: 0.5, keyY: 0.46, keySize: 0.25, seed: 66, specks: 200,
        clouds: [[-0.05, 0.98, 0.35, 0.09], [0.32, 1.0, 0.3, 0.08], [0.66, 0.97, 0.4, 0.1]],
        frontClouds: [[0.12, 1.06, 0.3, 0.08], [0.6, 1.07, 0.35, 0.08]],
      });
      text(ctx, 'W KEY CLUB', w * 0.19, h * 0.4, { font: `${w * 0.055}px "Archivo Black"`, color: CREAM, spacing: w * 0.002, shadow: ['rgba(10,50,60,0.45)', w * 0.008, w * 0.002] });
      text(ctx, 'one more W.', w * 0.81, h * 0.4, { font: `italic ${w * 0.07}px "Instrument Serif"`, color: CREAM, shadow: ['rgba(10,50,60,0.45)', w * 0.008, w * 0.002] });
    },
  },
];
