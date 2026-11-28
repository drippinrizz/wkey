// WKeyClub merch: small embroidered marks, tonal thread, quiet placement.
// Print files are flat artwork for the embroiderer. "detail-*" files are close-up
// renders of the embroidery on fabric, for the lookbook and store photos.
import { renderKeycap } from '/render/keycap.js';

export const C = {
  ink: '#111110', bone: '#F3F1EA', mute: '#7D7A71', acid: '#C6FF3D',
  black: '#1A1A18', ecru: '#E6E1D3', charcoal: '#2F2F2C',
  tonalOnBlack: '#3A3A36', tonalOnEcru: '#CFC8B6',
};

function setType(ctx, w, px, track = 0) { ctx.font = `${w} ${px}px Archivo`; ctx.letterSpacing = `${track * px}px`; ctx.textBaseline = 'alphabetic'; }
function width(ctx, s, w, px, track = 0) { setType(ctx, w, px, track); return ctx.measureText(s).width - track * px; }
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// ---------- marks (flat, one canvas each, drawn at a given scale) ----------

// Status mark: dot + word, e.g. "Online". Returns [w, h] in px at font size F.
function statusMark(ctx, x, y, F, word, dot, text) {
  ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(x + F * 0.24, y - F * 0.33, F * 0.15, 0, 7); ctx.fill();
  setType(ctx, 600, F, -0.02); ctx.fillStyle = text; ctx.fillText(word, x + F * 0.58, y);
}
const statusWidth = (ctx, F, word) => F * 0.58 + width(ctx, word, 600, F, -0.02);

// Keycap in line: skirt, dished top, corner bevels, W. One thread color.
function keyLine(ctx, x, y, s, c) {
  const sw = s * 0.045;
  ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = sw; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(x + sw / 2, y + sw / 2, s - sw, s - sw, s * 0.15); ctx.stroke();
  const tx = x + s * 0.13, ty = y + s * 0.08, tw = s * 0.74, th = s * 0.66;
  ctx.lineWidth = sw * 0.8; ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, s * 0.1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + s * 0.1, y + s * 0.9); ctx.lineTo(tx + s * 0.03, ty + th - s * 0.03);
  ctx.moveTo(x + s * 0.9, y + s * 0.9); ctx.lineTo(tx + tw - s * 0.03, ty + th - s * 0.03); ctx.stroke();
  setType(ctx, 800, s * 0.42); ctx.fillStyle = c; ctx.textAlign = 'center';
  ctx.fillText('W', x + s / 2, ty + th * 0.68); ctx.textAlign = 'left';
  ctx.restore();
}

// Keycap line mark + KEYCLUB, the site lockup in one thread color.
function lockup(ctx, x, y, F, c) {
  const s = F * 1.05;
  keyLine(ctx, x, y - s * 0.86, s, c);
  setType(ctx, 800, F, -0.055); ctx.fillStyle = c; ctx.fillText('KEYCLUB', x + s * 1.08, y);
}
const lockupWidth = (ctx, F) => F * 1.05 * 1.08 + width(ctx, 'KEYCLUB', 800, F, -0.055);

function nape(ctx, x, y, F, c) { setType(ctx, 600, F, 0.01); ctx.fillStyle = c; ctx.fillText('WKeyClub', x, y); }

// ---------- embroidery on fabric (for detail shots) ----------

function fabric(ctx, w, h, base, knit = true) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    // jersey knit: fine vertical wales with small V loops
    const wale = knit ? Math.sin((x / 7) * Math.PI) * 4 + Math.sin(((y + (Math.floor(x / 14) % 2) * 5) / 10) * Math.PI) * 2.5 : 0;
    const n = (rnd() - 0.5) * 14 + wale;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  // soft fold light
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,255,255,0.06)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

// Turn a flat mark into satin stitching: thread lines, raised edge, cast shadow.
function stitch(ctx, mark, w, h, angle = 62) {
  const m = canvas(w, h).getContext('2d');
  m.drawImage(mark, 0, 0);
  // thread texture: tight parallel lines, alternating light and shade
  const t = canvas(w, h), tx = t.getContext('2d');
  tx.drawImage(mark, 0, 0);
  tx.globalCompositeOperation = 'source-atop';
  tx.save(); tx.translate(w / 2, h / 2); tx.rotate((angle * Math.PI) / 180);
  const L = Math.hypot(w, h);
  for (let i = -L; i < L; i += 5) {
    tx.fillStyle = 'rgba(255,255,255,0.16)'; tx.fillRect(i, -L, 1.6, 2 * L);
    tx.fillStyle = 'rgba(0,0,0,0.22)'; tx.fillRect(i + 2.6, -L, 1.6, 2 * L);
  }
  tx.restore();
  // raised: light from top-left on the edges
  const hi = canvas(w, h), hx = hi.getContext('2d');
  hx.drawImage(mark, 0, 0); hx.globalCompositeOperation = 'source-in'; hx.fillStyle = 'rgba(255,255,255,0.35)'; hx.fillRect(0, 0, w, h);
  hx.globalCompositeOperation = 'destination-out'; hx.drawImage(mark, 3, 3);
  tx.globalCompositeOperation = 'source-atop'; tx.drawImage(hi, 0, 0);
  const lo = canvas(w, h), lx = lo.getContext('2d');
  lx.drawImage(mark, 0, 0); lx.globalCompositeOperation = 'source-in'; lx.fillStyle = 'rgba(0,0,0,0.4)'; lx.fillRect(0, 0, w, h);
  lx.globalCompositeOperation = 'destination-out'; lx.drawImage(mark, -3, -3);
  tx.drawImage(lo, 0, 0);
  // cast shadow on the fabric, then the thread
  ctx.save(); ctx.filter = 'blur(3px)'; ctx.globalAlpha = 0.55;
  const sh = canvas(w, h), sx = sh.getContext('2d');
  sx.drawImage(mark, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#000'; sx.fillRect(0, 0, w, h);
  ctx.drawImage(sh, 3, 4); ctx.restore();
  ctx.drawImage(t, 0, 0);
}

// Detail shot: fabric fills the frame, the mark is embroidered at the centre.
function detail(base, drawMark) {
  return (ctx, w, h) => {
    fabric(ctx, w, h, base);
    const mk = canvas(w, h);
    drawMark(mk.getContext('2d'), w, h);
    stitch(ctx, mk, w, h);
    // shallow depth of field: soften the edges of the frame
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  };
}

// Flat print file: fit the mark to the canvas with a small margin.
function flat(markW, draw) {
  return (ctx, w, h) => { const pad = w * 0.02; draw(ctx, pad, w - 2 * pad, h); };
}

const statusFlat = (word, dot, text) => flat(null, (ctx, x, W, h) => {
  const F = W / (statusWidth(ctx, 100, word) / 100); statusMark(ctx, x, h * 0.5 + F * 0.36, F, word, dot, text);
});

// ---------- club wordmark: WKEY over CLUB, both lines justified to one width ----------
export const COLORWAYS = [
  // [id, garment name, garment hex, ink name, ink hex]
  ['black-acid', 'Black', '#1A1A18', 'acid', '#C6FF3D'],
  ['black-bone', 'Black', '#1A1A18', 'bone', '#F3F1EA'],
  ['bone-ink', 'Bone', '#E6E1D3', 'ink', '#111110'],
  ['acid-ink', 'Acid', '#C6FF3D', 'ink', '#111110'],
  ['cobalt-bone', 'Cobalt', '#4B6BFF', 'bone', '#F3F1EA'],
  ['pink-ink', 'Bubble pink', '#F7A8D8', 'ink', '#111110'],
];

function clubStack(ctx, x, y, W, color, sub) {
  const lines = ['WKEY', 'CLUB'];
  const F = 1000;
  let top = y;
  ctx.fillStyle = color;
  for (const t of lines) {
    ctx.font = `900 ${F}px ArchivoX`; ctx.letterSpacing = `${-0.01 * F}px`; ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(t);
    const tw = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
    const capH = m.actualBoundingBoxAscent;
    const s = W / tw; // scale so every line runs the same width
    ctx.save(); ctx.translate(x + m.actualBoundingBoxLeft * s, top + capH * s); ctx.scale(s, s); ctx.fillText(t, 0, 0); ctx.restore();
    top += capH * s + W * 0.045;
  }
  if (sub) {
    const f = W * 0.06; setType(ctx, 600, f, 0.32);
    const sw = ctx.measureText(sub).width - 0.32 * f;
    ctx.fillText(sub, x + (W - sw) / 2, top + f * 0.75);
    top += f;
  }
  return top - y;
}
const stackDesign = (id, color, sub) => ({ id, w: 3000, h: sub ? 2950 : 2700, note: `WKEY/CLUB stack in ${color}. Centre chest, 10 in.`,
  draw: (ctx, w) => clubStack(ctx, w * 0.02, w * 0.02, w * 0.96, color, sub) });

// ---------- 2026 hoodie drop: small chest marks for Hold W, Forward Only, No Reverse ----------
function keyShot(px) { return renderKeycap(px); }
function fitDraw(ctx, img, x, y, w, h) { const s = Math.min(w / img.width, h / img.height); ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s); }
function brackets(ctx, x, y, w, h, len, lw, color) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'square';
  const c = [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]];
  for (const [cx, cy, dx, dy] of c) { ctx.beginPath(); ctx.moveTo(cx + dx * len, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * len); ctx.stroke(); }
  ctx.restore();
}

// ---------- Patch / Arch / Tonal drop ----------
function slashes(ctx, x, y, h, color, n = 3) {
  ctx.save(); ctx.fillStyle = color;
  for (let i = 0; i < n; i++) { const ox = x + i * h * 0.55; ctx.beginPath(); ctx.moveTo(ox + h * 0.32, y); ctx.lineTo(ox + h * 0.52, y); ctx.lineTo(ox + h * 0.2, y + h); ctx.lineTo(ox, y + h); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
// Nape mark: italic W inside corner brackets, three slashes under it.
function napeMark(ctx, x, y, s, color) {
  brackets(ctx, x, y, s, s * 0.9, s * 0.16, s * 0.035, color);
  ctx.save(); ctx.font = `800 ${s * 0.46}px Archivo`; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.translate(x + s / 2, y + s * 0.56); ctx.transform(1, 0, -0.2, 1, 0, 0); ctx.fillText('W', 0, 0); ctx.restore();
  slashes(ctx, x + s * 0.36, y + s * 0.66, s * 0.13, color);
}
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

export const DESIGNS = [
  { id: 'nape-w-bracket', w: 600, h: 560, note: 'Green bracketed W, under the back collar, 2 in.',
    draw: (ctx, w) => napeMark(ctx, w * 0.04, w * 0.04, w * 0.92, C.acid) },
  { id: 'back-arch-tee', w: 3600, h: 2400, note: 'Tee back, 12 in wide: nape mark plus arched WKEYCLUB.',
    draw: async (ctx, w) => {
      const s = w * 0.12; napeMark(ctx, (w - s) / 2, 0, s, C.acid);
      const arch = await loadImg('/print/arch-wordmark.png');
      const aw = w * 0.98, ah = arch.height * (aw / arch.width);
      ctx.drawImage(arch, (w - aw) / 2, s * 0.9 + w * 0.09, aw, ah);
    } },
  { id: 'crew-tonal-key', w: 3600, h: 3800, note: 'Crewneck front, 12 in: tonal keycap with line sweeps.',
    draw: (ctx, w, h) => {
      const grey = 'rgba(150,150,144,0.55)', thin = w * 0.0018;
      // label
      slashes(ctx, w * 0.02, h * 0.03, w * 0.032, C.acid);
      ctx.font = `700 ${w * 0.036}px Archivo`; ctx.letterSpacing = `${w * 0.002}px`; ctx.fillStyle = '#8f8e88'; ctx.textBaseline = 'top';
      ctx.fillText('WKEYCLUB', w * 0.12, h * 0.028);
      // frame lines
      ctx.strokeStyle = grey; ctx.lineWidth = thin;
      ctx.beginPath(); ctx.moveTo(w * 0.02, h * 0.13); ctx.lineTo(w * 0.17, h * 0.13); ctx.moveTo(w * 0.02, h * 0.13); ctx.lineTo(w * 0.02, h * 0.22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.97, h * 0.0); ctx.lineTo(w * 0.97, h * 0.86); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.955, h * 0.02); ctx.lineTo(w * 0.985, h * 0.02); ctx.stroke();
      // sweeping lines behind and below the key
      for (let i = 0; i < 9; i++) {
        const o = i * h * 0.022;
        ctx.beginPath(); ctx.moveTo(w * 0.45, h * 0.12 + o * 0.6);
        ctx.bezierCurveTo(w * 0.62, h * 0.02 + o * 0.6, w * 0.85, h * 0.06 + o, w * 0.97, h * 0.12 + o); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.04, h * 0.62 + o);
        ctx.bezierCurveTo(w * 0.3, h * 0.5 + o, w * 0.45, h * 0.78 + o * 1.2, w * 0.92, h * 0.74 + o * 1.4); ctx.stroke();
      }
      // the key, tonal: rendered then darkened to near-black grey
      const key = renderKeycap(2600, { face: '#4a4a46', ink: '#121211', yaw: -0.5, tilt: 0.55 });
      ctx.save(); ctx.filter = 'grayscale(1) brightness(0.95) contrast(1.05)';
      const kw = w * 0.64, kh = key.height * (kw / key.width);
      ctx.drawImage(key, w * 0.2, h * 0.19, kw, kh); ctx.restore();
      // bottom marks
      ctx.fillStyle = C.acid; ctx.fillRect(w * 0.02, h * 0.885, w * 0.05, h * 0.006);
      ctx.save(); ctx.strokeStyle = 'rgba(150,150,144,0.7)'; ctx.lineWidth = thin * 2;
      for (let i = 0; i < 22; i++) { const x = w * 0.03 + i * w * 0.0105; ctx.beginPath(); ctx.moveTo(x, h * 0.93); ctx.lineTo(x + w * 0.012, h * 0.905); ctx.stroke(); }
      ctx.strokeStyle = C.acid; ctx.lineWidth = thin * 2.5; const px = w * 0.955, py = h * 0.885;
      ctx.beginPath(); ctx.moveTo(px - w * 0.012, py); ctx.lineTo(px + w * 0.012, py); ctx.moveTo(px, py - w * 0.012); ctx.lineTo(px, py + w * 0.012); ctx.stroke(); ctx.restore();
    } },

  { id: 'chest-hold-w', w: 1050, h: 900, note: 'Hold W hoodie, left chest 3.5 in: the 3D keycap.',
    draw: (ctx, w, h) => fitDraw(ctx, keyShot(1600), 0, 0, w, h) },
  { id: 'chest-forward-only', w: 1200, h: 300, note: 'Forward Only hoodie, left chest 4 in: WKEYCLUB with the acid bar.',
    draw: (ctx, w, h) => {
      ctx.font = '900 300px ArchivoX'; ctx.letterSpacing = '0px'; ctx.textBaseline = 'alphabetic';
      const m = ctx.measureText('WKEYCLUB'); const tw = m.actualBoundingBoxRight + m.actualBoundingBoxLeft; const cap = m.actualBoundingBoxAscent;
      const s = (w * 0.98) / tw, top = 10;
      ctx.save(); ctx.translate(w * 0.01 + m.actualBoundingBoxLeft * s, top + cap * s); ctx.scale(s, s); ctx.fillStyle = C.ink; ctx.fillText('WKEYCLUB', 0, 0); ctx.restore();
      const by = top + cap * s + h * 0.12; ctx.fillStyle = C.acid;
      ctx.beginPath(); ctx.roundRect(w * 0.06, by, w * 0.62, h * 0.075, h * 0.04); ctx.fill();
    } },
  { id: 'chest-no-reverse', w: 1050, h: 1050, note: 'No Reverse hoodie, left chest 3.5 in: keycap in corner brackets.',
    draw: (ctx, w, h) => { brackets(ctx, w * 0.04, h * 0.04, w * 0.92, h * 0.92, w * 0.16, w * 0.025, C.bone); fitDraw(ctx, keyShot(1400), w * 0.18, h * 0.18, w * 0.64, h * 0.64); } },

  ...[...new Set(COLORWAYS.map((c) => c[4]))].map((ink) => stackDesign(`club-stack-${COLORWAYS.find((c) => c[4] === ink)[3]}`, ink, 'MEMBERS ONLY')),

  // ---- print files (flat artwork for embroidery) ----
  { id: 'online-chest', w: 900, h: 260, note: 'Online. Left chest, 3 in. Threads: bone, acid.', draw: statusFlat('Online', C.acid, C.bone) },
  { id: 'offline-chest', w: 900, h: 260, note: 'Offline. Left chest, 3 in. Threads: ink, warm grey.', draw: statusFlat('Offline', C.mute, C.ink) },
  { id: 'keycap-tonal-black', w: 600, h: 600, note: 'Keycap line mark, tonal on black. Left chest 1.75 in, or cap front 2 in.', draw: (ctx, w) => keyLine(ctx, w * 0.02, w * 0.02, w * 0.96, C.tonalOnBlack) },
  { id: 'keycap-bone', w: 600, h: 600, note: 'Keycap line mark in bone. Cap front, 2 in.', draw: (ctx, w) => keyLine(ctx, w * 0.02, w * 0.02, w * 0.96, C.bone) },
  { id: 'lockup-tonal-charcoal', w: 1200, h: 260, note: 'Keycap + KEYCLUB, ink thread on charcoal. Centre chest, 4 in, 3 in below the collar.',
    draw: (ctx, w, h) => { const F = (w * 0.96) / (lockupWidth(ctx, 100) / 100); lockup(ctx, w * 0.02, h * 0.5 + F * 0.36, F, C.ink); } },
  { id: 'nape-bone', w: 600, h: 120, note: 'WKeyClub under the back collar, 2 in. Bone.', draw: (ctx, w, h) => { const F = (w * 0.96) / (width(ctx, 'WKeyClub', 600, 100, 0.01) / 100); nape(ctx, w * 0.02, h * 0.5 + F * 0.36, F, C.bone); } },
  { id: 'nape-ink', w: 600, h: 120, note: 'WKeyClub under the back collar, 2 in. Ink.', draw: (ctx, w, h) => { const F = (w * 0.96) / (width(ctx, 'WKeyClub', 600, 100, 0.01) / 100); nape(ctx, w * 0.02, h * 0.5 + F * 0.36, F, C.ink); } },
  { id: 'keycap-cream', w: 2400, h: 2400, note: 'The W keycap, product shot.',
    draw: (ctx, w, h) => { const k = renderKeycap(2200); const s = Math.min(w / k.width, h / k.height) * 0.92; ctx.drawImage(k, (w - k.width * s) / 2, (h - k.height * s) / 2, k.width * s, k.height * s); } },

  // ---- detail shots (embroidery on fabric) ----
  { id: 'detail-online', w: 1400, h: 1000, draw: detail(C.black, (ctx, w, h) => { const F = 210; statusMark(ctx, (w - statusWidth(ctx, F, 'Online')) / 2, h / 2 + F * 0.36, F, 'Online', C.acid, '#E9E6DC'); }) },
  { id: 'detail-offline', w: 1400, h: 1000, draw: detail(C.ecru, (ctx, w, h) => { const F = 210; statusMark(ctx, (w - statusWidth(ctx, F, 'Offline')) / 2, h / 2 + F * 0.36, F, 'Offline', C.mute, '#1C1C1A'); }) },
  { id: 'detail-keycap', w: 1400, h: 1000, draw: detail(C.black, (ctx, w, h) => keyLine(ctx, w / 2 - 230, h / 2 - 230, 460, '#45453F')) },
  { id: 'detail-lockup', w: 1400, h: 1000, draw: detail(C.charcoal, (ctx, w, h) => { const F = 150; lockup(ctx, (w - lockupWidth(ctx, F)) / 2, h / 2 + F * 0.4, F, '#141413'); }) },
];
