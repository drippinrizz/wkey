// WKeyClub merch artwork. Each design draws onto a canvas at print size (300 DPI).
import { renderKeycap, trim } from '/render/keycap.js';

export const C = { ink: '#111110', bone: '#F3F1EA', bone2: '#D3D0C6', mute: '#7D7A71', acid: '#C6FF3D', cobalt: '#4B6BFF', white: '#FFFFFF' };

const font = (w, px) => `${w} ${px}px Archivo`;
function setType(ctx, w, px, track = 0) { ctx.font = font(w, px); ctx.letterSpacing = `${track * px}px`; ctx.textBaseline = 'alphabetic'; }
function width(ctx, s, w, px, track = 0) { setType(ctx, w, px, track); return ctx.measureText(s).width - track * px; }

// Keycap + KEYCLUB, as in the site header and homepage hero.
function wordmark(ctx, W, H, color) {
  const track = -0.055;
  const F = Math.floor(W / (width(ctx, 'KEYCLUB', 800, 100, track) / 100 + 1.3) * 0.995);
  const key = renderKeycap(2000);
  const kh = 1.3 * F, kw = key.width * (kh / key.height);
  const base = H - 0.1 * F;
  ctx.drawImage(key, 0, base + 0.14 * F - kh, kw, kh);
  setType(ctx, 800, F, track); ctx.fillStyle = color;
  ctx.fillText('KEYCLUB', kw - 0.04 * F, base);
}

function headline(ctx, W, text, sub, color, subColor) {
  const track = -0.035;
  const F = Math.floor(W / (width(ctx, text, 800, 100, track) / 100));
  setType(ctx, 800, F, track); ctx.fillStyle = color; ctx.fillText(text, 0, 0.82 * F);
  if (sub) { setType(ctx, 400, F * 0.2); ctx.fillStyle = subColor; ctx.fillText(sub, 0.02 * F, 1.2 * F); }
  return F;
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// Front-facing flat keycap for embroidery: three thread colors, no gradients.
function flatKeycap(ctx, x, y, s) {
  rr(ctx, x, y, s, s, s * 0.14); ctx.fillStyle = '#CFC8B6'; ctx.fill();
  rr(ctx, x + s * 0.1, y + s * 0.05, s * 0.8, s * 0.74, s * 0.11); ctx.fillStyle = '#F1ECDF'; ctx.fill();
  setType(ctx, 800, s * 0.56); ctx.fillStyle = C.ink; ctx.textAlign = 'center';
  ctx.fillText('W', x + s / 2, y + s * 0.62); ctx.textAlign = 'left';
}

function dieCut(img, pad) {
  const o = document.createElement('canvas'); o.width = img.width + pad * 2; o.height = img.height + pad * 2;
  const x = o.getContext('2d');
  for (let a = 0; a < 64; a++) { const t = (a / 64) * Math.PI * 2; x.drawImage(img, pad + Math.cos(t) * pad, pad + Math.sin(t) * pad); }
  x.globalCompositeOperation = 'source-in'; x.fillStyle = C.white; x.fillRect(0, 0, o.width, o.height);
  x.globalCompositeOperation = 'source-over'; x.drawImage(img, pad, pad);
  return o;
}

export const DESIGNS = [
  { id: 'wordmark-ink', w: 3300, h: 900, note: 'Wordmark, ink text. Acid hoodie, chest, 11 in.',
    draw: (ctx, w, h) => wordmark(ctx, w, h, C.ink) },
  { id: 'wordmark-bone', w: 3300, h: 900, note: 'Wordmark, bone text. Black tee or hoodie, chest, 11 in.',
    draw: (ctx, w, h) => wordmark(ctx, w, h, C.bone) },
  { id: 'brb-front', w: 3300, h: 900, note: 'Be right back. Black hoodie, chest, 11 in.',
    draw: (ctx, w) => headline(ctx, w, 'Be right back', 'Short break. Back in a moment.', C.bone, C.bone2) },
  { id: 'brb-back', w: 1050, h: 120, note: 'Below the back collar, 3.5 in.',
    draw: (ctx, w) => { const F = Math.floor(w / (width(ctx, 'Streaming with WKeyClub', 600, 100) / 100)); setType(ctx, 600, F); ctx.fillStyle = C.bone2; ctx.fillText('Streaming with WKeyClub', 0, F * 0.85); } },
  { id: 'starting-soon', w: 3300, h: 2050, note: 'Starting soon, with the countdown card. Bone tee, front, 11 in.',
    draw: (ctx, w) => {
      const F = headline(ctx, w, 'Starting soon', 'Settle in. We start in a few minutes.', C.ink, '#4A4842');
      const y = 1.55 * F, cw = w * 0.42, ch = cw * 0.5;
      rr(ctx, 0, y, cw, ch, cw * 0.035); ctx.fillStyle = C.ink; ctx.fill();
      setType(ctx, 600, ch * 0.09); ctx.fillStyle = C.bone2; ctx.fillText('Starting in', cw * 0.08, y + ch * 0.22);
      setType(ctx, 800, ch * 0.5, -0.02); ctx.fillStyle = C.bone; ctx.fillText('05:00', cw * 0.075, y + ch * 0.7);
      rr(ctx, cw * 0.08, y + ch * 0.8, cw * 0.84, ch * 0.045, ch * 0.02); ctx.fillStyle = '#2A2A26'; ctx.fill();
      rr(ctx, cw * 0.08, y + ch * 0.8, cw * 0.84 * 0.3, ch * 0.045, ch * 0.02); ctx.fillStyle = C.cobalt; ctx.fill();
    } },
  { id: 'offline-beanie', w: 1200, h: 300, note: 'Offline. Black beanie cuff, 4 in embroidery, 2 thread colors.',
    draw: (ctx, w, h) => {
      const F = 230; ctx.fillStyle = C.mute; ctx.beginPath(); ctx.arc(F * 0.32, h * 0.52, F * 0.2, 0, 7); ctx.fill();
      setType(ctx, 800, F, -0.03); ctx.fillStyle = C.bone; ctx.fillText('Offline', F * 0.72, h * 0.52 + F * 0.36);
    } },
  { id: 'online-front', w: 3000, h: 980, note: 'Online, with a green status dot. Black hoodie, chest, 10 in.',
    draw: (ctx, w, h) => {
      const F = Math.floor(w / (0.68 + width(ctx, 'Online', 800, 100, -0.035) / 100) * 0.99);
      ctx.fillStyle = C.acid; ctx.beginPath(); ctx.arc(F * 0.3, h * 0.5, F * 0.19, 0, 7); ctx.fill();
      setType(ctx, 800, F, -0.035); ctx.fillStyle = C.bone; ctx.fillText('Online', F * 0.68, h * 0.5 + F * 0.36);
    } },
  { id: 'hat-keycap', w: 1200, h: 1200, note: 'Flat keycap for cap embroidery, 2.25 in, 3 thread colors.',
    draw: (ctx, w) => flatKeycap(ctx, 30, 30, w - 60) },
  { id: 'keycap-cream', w: 3000, h: 3000, note: 'The logo keycap, 3D. Product shot and large prints.',
    draw: (ctx, w, h) => { const k = renderKeycap(2400); const s = Math.min(w / k.width, h / k.height); ctx.drawImage(k, (w - k.width * s) / 2, (h - k.height * s) / 2, k.width * s, k.height * s); } },
  { id: 'keycap-acid', w: 3000, h: 3000, note: 'Acid keycap with ink W, 3D. Product shot.',
    draw: (ctx, w, h) => { const k = renderKeycap(2400, { face: C.acid, ink: C.ink, yaw: 0.42 }); const s = Math.min(w / k.width, h / k.height); ctx.drawImage(k, (w - k.width * s) / 2, (h - k.height * s) / 2, k.width * s, k.height * s); } },
  { id: 'sticker', w: 1200, h: 1200, note: '4 in die-cut sticker. The white edge is the cut line.',
    draw: (ctx, w, h) => { const k = renderKeycap(1000); const d = dieCut(k, 40); const s = Math.min(w / d.width, h / d.height); ctx.drawImage(d, (w - d.width * s) / 2, (h - d.height * s) / 2, d.width * s, d.height * s); } },
];
export { trim };
