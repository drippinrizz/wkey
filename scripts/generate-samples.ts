/**
 * Procedurally generates the original sample imagery used as default image values in the
 * catalog templates (and by the fictional "Night Owl" preview brand).
 *
 *   npx tsx scripts/generate-samples.ts
 *
 * Everything here is drawn with Canvas2D code — no stock photos, no game art, no third-party marks.
 * Output: apps/web/public/template-assets/samples/*
 */
import { createCanvas, GlobalFonts, type SKRSContext2D, type Canvas } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve(import.meta.dirname, '../apps/web/public/template-assets/samples');
fs.mkdirSync(OUT, { recursive: true });
GlobalFonts.registerFromPath(path.resolve(import.meta.dirname, '../apps/web/public/fonts/space-grotesk-700.ttf'), 'Space Grotesk');

type Ctx = SKRSContext2D;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

async function save(canvas: Canvas, name: string) {
  const ext = path.extname(name).slice(1);
  const buf = ext === 'png' ? await canvas.encode('png') : await canvas.encode('webp', 80);
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log(`${name.padEnd(28)} ${(buf.length / 1024).toFixed(0)} KB`);
}

function lin(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function rad(ctx: Ctx, x: number, y: number, r: number, stops: [number, string][]) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

function grain(ctx: Ctx, w: number, h: number, amount: number, seed = 3) {
  const r = rng(seed);
  const n = Math.round(w * h * 0.04);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${amount * r()})` : `rgba(0,0,0,${amount * r()})`;
    ctx.fillRect(r() * w, r() * h, 1.5, 1.5);
  }
}

/* ------------------------------------------------------------------ creator silhouette (transparent cutout) */

/** Head-and-shoulders creator with headset, as a Path-building function in a 1000×1100 box. */
function creatorPath(ctx: Ctx, dx = 0, dy = 0) {
  const p = (x: number, y: number) => [x + dx, y + dy] as const;
  ctx.beginPath();
  // torso / hoodie
  ctx.moveTo(...p(40, 1100));
  ctx.bezierCurveTo(...p(50, 900), ...p(120, 790), ...p(300, 745));
  ctx.bezierCurveTo(...p(360, 730), ...p(405, 700), ...p(420, 650));
  // neck
  ctx.lineTo(...p(425, 600));
  ctx.lineTo(...p(575, 600));
  ctx.lineTo(...p(580, 650));
  ctx.bezierCurveTo(...p(595, 700), ...p(640, 730), ...p(700, 745));
  ctx.bezierCurveTo(...p(880, 790), ...p(950, 900), ...p(960, 1100));
  ctx.closePath();
  // head
  ctx.moveTo(...p(500, 175));
  ctx.bezierCurveTo(...p(640, 175), ...p(700, 280), ...p(695, 400));
  ctx.bezierCurveTo(...p(690, 520), ...p(610, 640), ...p(500, 645));
  ctx.bezierCurveTo(...p(390, 640), ...p(310, 520), ...p(305, 400));
  ctx.bezierCurveTo(...p(300, 280), ...p(360, 175), ...p(500, 175));
  ctx.closePath();
  // headset ear cups
  ctx.moveTo(...p(270, 360));
  ctx.roundRect(...p(258, 330), 78, 150, 30);
  ctx.moveTo(...p(670, 360));
  ctx.roundRect(...p(664, 330), 78, 150, 30);
}

function headsetBand(ctx: Ctx, dx = 0, dy = 0) {
  ctx.beginPath();
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.arc(500 + dx, 400 + dy, 232, Math.PI * 1.08, Math.PI * 1.92);
}

async function creatorCutout(name: string, rimA: string, rimB: string, body: [string, string]) {
  const W = 1000;
  const H = 1100;
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');

  // base silhouette
  ctx.fillStyle = lin(ctx, 0, 150, 0, H, [
    [0, body[0]],
    [1, body[1]],
  ]);
  creatorPath(ctx);
  ctx.fill();
  ctx.strokeStyle = body[0];
  headsetBand(ctx);
  ctx.stroke();

  // subtle face plane
  ctx.save();
  creatorPath(ctx);
  ctx.clip();
  ctx.fillStyle = rad(ctx, 470, 380, 260, [
    [0, 'rgba(255,255,255,0.09)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.fillRect(0, 0, W, H);
  // hoodie seam + drawstrings
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(500, 700);
  ctx.lineTo(500, 1100);
  ctx.moveTo(455, 690);
  ctx.lineTo(445, 860);
  ctx.moveTo(545, 690);
  ctx.lineTo(555, 860);
  ctx.stroke();
  ctx.restore();

  // rim lights: silhouette in rim colour minus a blurred, offset silhouette
  for (const [color, ox] of [
    [rimA, 22],
    [rimB, -22],
  ] as const) {
    const r = createCanvas(W, H);
    const rc = r.getContext('2d');
    rc.fillStyle = color;
    creatorPath(rc);
    rc.fill();
    rc.strokeStyle = color;
    headsetBand(rc);
    rc.stroke();
    rc.globalCompositeOperation = 'destination-out';
    rc.filter = 'blur(10px)';
    rc.fillStyle = '#000';
    creatorPath(rc, ox, 10);
    rc.fill();
    rc.strokeStyle = '#000';
    headsetBand(rc, ox, 10);
    rc.stroke();
    rc.filter = 'none';
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.drawImage(r, 0, 0);
    ctx.restore();
  }

  // mic boom
  ctx.strokeStyle = body[0];
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(705, 455);
  ctx.quadraticCurveTo(700, 580, 590, 590);
  ctx.stroke();
  ctx.fillStyle = body[0];
  ctx.beginPath();
  ctx.ellipse(578, 590, 26, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rimB;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(709, 470);
  ctx.quadraticCurveTo(706, 586, 600, 597);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // headset LED accents
  ctx.fillStyle = rimA;
  ctx.shadowColor = rimA;
  ctx.shadowBlur = 18;
  ctx.fillRect(282, 390, 8, 40);
  ctx.fillStyle = rimB;
  ctx.shadowColor = rimB;
  ctx.fillRect(710, 390, 8, 40);
  ctx.shadowBlur = 0;

  await save(c, name);
}

/* ------------------------------------------------------------------ neon city */

async function neonCity() {
  const W = 1920;
  const H = 1080;
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(11);
  const horizon = H * 0.74;
  // sky: deep indigo up top into a smoggy magenta band at the skyline
  ctx.fillStyle = lin(ctx, 0, 0, 0, H, [
    [0, '#060312'],
    [0.42, '#160a2e'],
    [0.62, '#3c1150'],
    [0.74, '#5c1a55'],
    [1, '#05030a'],
  ]);
  ctx.fillRect(0, 0, W, H);
  // city glow pools on the horizon
  for (const [gx, gy, col, rr] of [
    [W * 0.3, H * 0.52, 'rgba(255,46,136,0.33)', 740],
    [W * 0.72, H * 0.5, 'rgba(46,160,255,0.24)', 780],
    [W * 0.52, H * 0.6, 'rgba(255,120,80,0.16)', 560],
  ] as const) {
    ctx.fillStyle = rad(ctx, gx, gy, rr, [
      [0, col],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(0, 0, W, H);
  }

  // windows lit in contiguous runs (whole floors and office blocks), not confetti
  const paintWindows = (x: number, top: number, bw: number, bh: number, dim: number, tintWarm: boolean) => {
    const gx = 7;
    const gy = 5;
    const cw = 16;
    const chh = 23;
    const cols = Math.floor((bw - gx * 2) / cw);
    const rows = Math.floor((bh - 26) / chh);
    for (let cy = 0; cy < rows; cy++) {
      const floorOn = r() < 0.52; // many floors fully dark
      let lit = false;
      for (let cx = 0; cx < cols; cx++) {
        lit = r() < (lit ? 0.8 : floorOn ? 0.3 : 0.03); // clustered runs
        if (!lit) continue;
        const warm = tintWarm ? r() > 0.18 : r() > 0.72;
        ctx.fillStyle = warm ? '#ffd9a0' : '#a9c6ff';
        ctx.globalAlpha = dim * (0.5 + r() * 0.5);
        ctx.fillRect(x + gx + cx * cw, top + gy + 12 + cy * chh, 9, 13);
        if (r() > 0.88) {
          // the odd bright room bleeds a little light
          ctx.globalAlpha = dim * 0.1;
          ctx.fillRect(x + gx + cx * cw - 3, top + gy + 9 + cy * chh, 15, 19);
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  // kanji-ish vertical neon sign; returns its x for street reflections
  const signs: [number, number, string][] = [];
  const drawSign = (sx: number, sy: number, col: string, sc: number) => {
    const sw = 44 * sc;
    const sh = (150 + r() * 90) * sc;
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 26;
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.5 * sc;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 7 * sc);
    ctx.stroke();
    // glyph strokes: short random horizontals/verticals/diagonals per cell
    const cells = Math.max(2, Math.floor(sh / (46 * sc)));
    for (let k = 0; k < cells; k++) {
      const cy0 = sy + 10 * sc + k * (sh - 20 * sc) / cells;
      const ch = (sh - 20 * sc) / cells - 10 * sc;
      ctx.lineWidth = 3 * sc;
      ctx.beginPath();
      for (let s2 = 0; s2 < 3; s2++) {
        const fx = sx + 8 * sc + r() * (sw - 26 * sc);
        const fy = cy0 + r() * ch * 0.6;
        if (r() > 0.5) {
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + (sw - 20 * sc) * (0.4 + r() * 0.5), fy);
        } else {
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + (r() - 0.5) * 10 * sc, fy + ch * (0.4 + r() * 0.5));
        }
      }
      ctx.stroke();
    }
    // bright core pass
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.4 * sc;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 7 * sc);
    ctx.stroke();
    ctx.restore();
    signs.push([sx + sw / 2, sy + sh, col]);
  };

  const neon = ['#2EF2FF', '#FF2E88', '#FFB020'];
  // four building layers, back to front, with atmospheric haze between them
  const layers = [
    { minH: 280, maxH: 620, color: '#241036', win: 0.0, wmin: 70, wmax: 150, rise: 0 },
    { minH: 220, maxH: 520, color: '#180b29', win: 0.35, wmin: 90, wmax: 190, rise: 30 },
    { minH: 210, maxH: 470, color: '#120822', win: 0.8, wmin: 130, wmax: 250, rise: 60 },
    { minH: 130, maxH: 380, color: '#070310', win: 1, wmin: 170, wmax: 330, rise: 95 },
  ];
  for (const [li, L] of layers.entries()) {
    let x = -40 - r() * 60;
    while (x < W) {
      const bw = L.wmin + r() * (L.wmax - L.wmin);
      const bh = L.minH + r() * (L.maxH - L.minH);
      const top = horizon - bh + L.rise;
      ctx.fillStyle = L.color;
      ctx.fillRect(x, top, bw, H - top);
      // stepped crowns + rooftop antennas on taller towers
      if (li >= 1 && r() > 0.5) {
        const cw2 = bw * (0.3 + r() * 0.3);
        ctx.fillRect(x + (bw - cw2) / 2, top - 18 - r() * 22, cw2, 40);
      }
      if (li >= 2 && bh > 300 && r() > 0.45) {
        const ax = x + bw * (0.25 + r() * 0.5);
        const ah = 26 + r() * 46;
        ctx.strokeStyle = L.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax, top);
        ctx.lineTo(ax, top - ah);
        ctx.stroke();
        ctx.fillStyle = '#ff3b4e';
        ctx.shadowColor = '#ff3b4e';
        ctx.shadowBlur = 10;
        ctx.fillRect(ax - 2, top - ah - 3, 4, 4);
        ctx.shadowBlur = 0;
      }
      if (L.win > 0 && r() < L.win) paintWindows(x, top, bw, bh, li === 1 ? 0.3 : li === 2 ? 0.6 : 0.95, r() > 0.35);
      // faint cool rim along front-building tops, lit by the sky glow
      if (li === 3) {
        ctx.fillStyle = 'rgba(46,242,255,0.14)';
        ctx.fillRect(x, top, bw, 2);
      }
      if (li >= 2 && r() > 0.62) drawSign(x + bw * (0.15 + r() * 0.5), top + 40 + r() * 90, neon[Math.floor(r() * neon.length)], li === 3 ? 1 : 0.7);
      x += bw + 4 + r() * 10 + (li === 0 && r() > 0.6 ? 60 + r() * 120 : 0);
    }
    // haze band separating this layer from the next
    ctx.fillStyle = lin(ctx, 0, horizon - 320 + li * 90, 0, horizon + 40 + li * 30, [
      [0, 'rgba(92,26,85,0)'],
      [1, `rgba(92,26,85,${0.26 - li * 0.06})`],
    ]);
    ctx.fillRect(0, 0, W, horizon + 40 + li * 30);
  }

  // street: wet asphalt + mirrored skyline + neon smear under the signs
  const street = horizon + 80;
  ctx.fillStyle = lin(ctx, 0, street, 0, H, [
    [0, '#0b0714'],
    [1, '#020105'],
  ]);
  ctx.fillRect(0, street, W, H);
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.filter = 'blur(5px)';
  ctx.translate(0, street * 2);
  ctx.scale(1, -1);
  ctx.drawImage(c, 0, 0, W, street, 0, 0, W, street);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.filter = 'blur(16px)';
  ctx.translate(0, street * 2);
  ctx.scale(1, -1.6);
  ctx.drawImage(c, 0, 0, W, street, 0, -street * 0.22, W, street);
  ctx.restore();
  ctx.filter = 'none';
  for (const [sx2, , col] of signs) {
    ctx.fillStyle = lin(ctx, 0, street, 0, H, [
      [0, col + '55'],
      [1, col + '00'],
    ]);
    ctx.globalAlpha = 0.16;
    ctx.fillRect(sx2 - 26, street, 52, H - street);
    ctx.globalAlpha = 1;
  }
  // darken street edges so the smear reads as puddle light
  ctx.fillStyle = lin(ctx, 0, street, 0, H, [
    [0, 'rgba(2,1,5,0)'],
    [1, 'rgba(2,1,5,0.8)'],
  ]);
  ctx.fillRect(0, street, W, H - street);

  // rain: sparse, consistent angle, mostly over the sky
  ctx.strokeStyle = 'rgba(190,225,255,0.10)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 420; i++) {
    const x = r() * W;
    const y = r() * H;
    const l = 24 + r() * 34;
    ctx.moveTo(x, y);
    ctx.lineTo(x - l * 0.16, y + l);
  }
  ctx.stroke();
  // low fog hugging the skyline
  ctx.fillStyle = lin(ctx, 0, horizon - 120, 0, street, [
    [0, 'rgba(155,92,255,0)'],
    [1, 'rgba(155,92,255,0.10)'],
  ]);
  ctx.fillRect(0, 0, W, street);
  grain(ctx, W, H, 0.04);
  await save(c, 'scene-neon-city.webp');
}

/* ------------------------------------------------------------------ low-poly terrain */

async function terrain() {
  const W = 1920;
  const H = 1080;
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(29);
  ctx.fillStyle = lin(ctx, 0, 0, 0, H * 0.7, [
    [0, '#1b1440'],
    [0.45, '#7a2f6b'],
    [0.8, '#ff8a4c'],
    [1, '#ffd27a'],
  ]);
  ctx.fillRect(0, 0, W, H);
  // sun
  ctx.fillStyle = rad(ctx, W * 0.66, H * 0.5, 420, [
    [0, 'rgba(255,240,200,0.9)'],
    [0.18, 'rgba(255,200,120,0.6)'],
    [1, 'rgba(255,140,80,0)'],
  ]);
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff1d2';
  ctx.beginPath();
  ctx.arc(W * 0.66, H * 0.5, 70, 0, Math.PI * 2);
  ctx.fill();

  const ranges = [
    { base: 0.58, amp: 0.2, tone: [88, 40, 96], fog: 0.55 },
    { base: 0.66, amp: 0.18, tone: [58, 28, 72], fog: 0.35 },
    { base: 0.76, amp: 0.16, tone: [34, 18, 46], fog: 0.15 },
    { base: 0.88, amp: 0.12, tone: [16, 10, 24], fog: 0 },
  ];
  for (const R of ranges) {
    const n = 14;
    const ridge: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * W;
      const y = H * (R.base - R.amp * (0.3 + 0.7 * Math.abs(Math.sin(i * 1.7 + r() * 2))) * r() * 1.4);
      ridge.push([x, y]);
    }
    // triangulate strip between ridge and a mid line
    const mid: [number, number][] = ridge.map(([x, y]) => [x + (r() - 0.5) * 60, y + (H - y) * 0.45]);
    const shade = (k: number) => {
      const [a, b, cc] = R.tone;
      const f = 0.75 + k * 0.5;
      const fog = R.fog;
      const mix = (v: number, t: number) => Math.round(v * f * (1 - fog) + t * fog);
      return `rgb(${mix(a, 255)},${mix(b, 160)},${mix(cc, 130)})`;
    };
    for (let i = 0; i < n; i++) {
      const tris: [number, number][][] = [
        [ridge[i], ridge[i + 1], mid[i]],
        [ridge[i + 1], mid[i + 1], mid[i]],
        [mid[i], mid[i + 1], [mid[i][0], H]],
        [mid[i + 1], [mid[i + 1][0], H], [mid[i][0], H]],
      ];
      tris.forEach((t, k) => {
        const lightSide = ridge[i + 1][1] < ridge[i][1] ? 0.3 : -0.1;
        ctx.fillStyle = shade(r() * 0.4 + (k === 0 ? lightSide : 0) - k * 0.08);
        ctx.beginPath();
        ctx.moveTo(...t[0]);
        ctx.lineTo(...t[1]);
        ctx.lineTo(...t[2]);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    }
  }
  // stars
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`;
    ctx.fillRect(r() * W, r() * H * 0.35, 2, 2);
  }
  grain(ctx, W, H, 0.04, 8);
  await save(c, 'scene-low-poly.webp');
}

/* ------------------------------------------------------------------ arena */

async function arena() {
  const W = 1920;
  const H = 1080;
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(5);
  ctx.fillStyle = '#05070a';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = rad(ctx, W / 2, H * 0.62, 1100, [
    [0, '#1d2a33'],
    [0.5, '#0b1014'],
    [1, '#030405'],
  ]);
  ctx.fillRect(0, 0, W, H);
  // stands: rows of tiny lights
  for (let row = 0; row < 18; row++) {
    const y = H * 0.18 + row * 18;
    for (let i = 0; i < 160; i++) {
      if (r() > 0.45) continue;
      const x = (i / 160) * W + (row % 2) * 6;
      ctx.fillStyle = `rgba(${r() > 0.85 ? '255,59,59' : '200,220,255'},${0.08 + r() * 0.25})`;
      ctx.fillRect(x, y + Math.sin(i / 25) * 10, 3, 3);
    }
  }
  // light beams
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, col] of [
    [W * 0.18, 'rgba(255,70,70,'],
    [W * 0.5, 'rgba(220,235,255,'],
    [W * 0.82, 'rgba(255,70,70,'],
  ] as const) {
    ctx.fillStyle = lin(ctx, x, 0, x, H * 0.8, [
      [0, col + '0.35)'],
      [1, col + '0)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x - 30, 0);
    ctx.lineTo(x + 30, 0);
    ctx.lineTo(W / 2 + (x - W / 2) * 0.2 + 260, H * 0.8);
    ctx.lineTo(W / 2 + (x - W / 2) * 0.2 - 260, H * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // platform: concentric ellipses
  const cx = W / 2;
  const cy = H * 0.8;
  ctx.fillStyle = rad(ctx, cx, cy, 700, [
    [0, '#2a3540'],
    [1, '#080b0e'],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 820, 200, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 6; k++) {
    ctx.strokeStyle = k % 2 ? 'rgba(255,59,59,0.5)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = k % 2 ? 3 : 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 820 - k * 120, 200 - k * 30, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // hex pattern on the floor, squashed
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.24);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 3;
  const s = 60;
  for (let q = -14; q <= 14; q++)
    for (let p = -8; p <= 8; p++) {
      const hx = q * s * 1.5;
      const hy = p * s * 1.732 + (q % 2 ? s * 0.866 : 0);
      if (hx * hx + hy * hy > 800 * 800) continue;
      ctx.beginPath();
      for (let a = 0; a < 6; a++) ctx.lineTo(hx + Math.cos((a * Math.PI) / 3) * s, hy + Math.sin((a * Math.PI) / 3) * s);
      ctx.closePath();
      ctx.stroke();
    }
  ctx.restore();
  // dust particles
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(255,255,255,${r() * 0.35})`;
    const sz = r() * 3;
    ctx.fillRect(r() * W, r() * H * 0.85, sz, sz);
  }
  grain(ctx, W, H, 0.05, 21);
  await save(c, 'scene-arena.webp');
}

/* ------------------------------------------------------------------ cozy room */

async function cozyRoom() {
  const W = 1920;
  const H = 1080;
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(77);
  ctx.fillStyle = lin(ctx, 0, 0, 0, H, [
    [0, '#3b2a22'],
    [1, '#1f1511'],
  ]);
  ctx.fillRect(0, 0, W, H);
  // window with dusk outside
  const wx = 1120;
  const wy = 140;
  const ww = 560;
  const wh = 520;
  ctx.fillStyle = lin(ctx, 0, wy, 0, wy + wh, [
    [0, '#f2a65a'],
    [0.6, '#f7c98b'],
    [1, '#ffe4b8'],
  ]);
  ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = 'rgba(80,40,30,0.35)';
  for (let i = 0; i < 6; i++) {
    const hx = wx + i * 100 + r() * 30;
    ctx.beginPath();
    ctx.moveTo(hx, wy + wh);
    ctx.lineTo(hx + 50, wy + wh - 120 - r() * 120);
    ctx.lineTo(hx + 110, wy + wh);
    ctx.fill();
  }
  ctx.strokeStyle = '#2a1c16';
  ctx.lineWidth = 22;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2);
  ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();
  // light spill
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rad(ctx, wx + ww / 2, wy + wh / 2, 900, [
    [0, 'rgba(255,170,90,0.35)'],
    [1, 'rgba(255,170,90,0)'],
  ]);
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  // shelf with plant + books
  ctx.fillStyle = '#2a1c16';
  ctx.fillRect(160, 330, 640, 22);
  const bookCols = ['#c9673a', '#7e9a6b', '#e7c07a', '#8a4b3a', '#5f7d8c'];
  let bx = 200;
  for (let i = 0; i < 9; i++) {
    const bw = 26 + r() * 22;
    const bh = 110 + r() * 60;
    ctx.fillStyle = bookCols[i % bookCols.length];
    ctx.fillRect(bx, 330 - bh, bw, bh);
    bx += bw + 3;
  }
  // pot + leaves
  ctx.fillStyle = '#b5653d';
  ctx.beginPath();
  ctx.moveTo(620, 330);
  ctx.lineTo(740, 330);
  ctx.lineTo(725, 250);
  ctx.lineTo(635, 250);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6f8f5a';
  for (let i = 0; i < 9; i++) {
    ctx.save();
    ctx.translate(680, 250);
    ctx.rotate(-1.4 + i * 0.35);
    ctx.beginPath();
    ctx.ellipse(0, -80, 22, 80, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // desk
  ctx.fillStyle = '#4a3226';
  ctx.fillRect(0, 820, W, 260);
  ctx.fillStyle = '#5a3d2e';
  ctx.fillRect(0, 820, W, 20);
  // mug with steam
  ctx.fillStyle = '#efe3cf';
  ctx.beginPath();
  ctx.roundRect(1380, 700, 120, 130, 18);
  ctx.fill();
  ctx.strokeStyle = '#efe3cf';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(1505, 760, 32, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,220,0.25)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(1410 + k * 30, 680);
    ctx.bezierCurveTo(1390 + k * 30, 640, 1440 + k * 30, 610, 1415 + k * 30, 560);
    ctx.stroke();
  }
  // lamp glow left
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rad(ctx, 300, 700, 500, [
    [0, 'rgba(255,190,110,0.35)'],
    [1, 'rgba(255,190,110,0)'],
  ]);
  ctx.fillRect(0, 0, W, H);
  // bokeh
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    const y = r() * H * 0.8;
    const rr = 20 + r() * 60;
    ctx.fillStyle = rad(ctx, x, y, rr, [
      [0, `rgba(255,${180 + Math.round(r() * 50)},120,${0.08 + r() * 0.12})`],
      [0.85, 'rgba(255,200,120,0.05)'],
      [1, 'rgba(255,200,120,0)'],
    ]);
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.filter = 'blur(2px)';
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  grain(ctx, W, H, 0.06, 4);
  await save(c, 'scene-cozy-room.webp');
}

/* ------------------------------------------------------------------ studio soft gradient (clean / minimal) */

async function studioSoft() {
  const W = 1920;
  const H = 1080;
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = lin(ctx, 0, 0, W, H, [
    [0, '#dfe6f1'],
    [1, '#b9c6da'],
  ]);
  ctx.fillRect(0, 0, W, H);
  ctx.filter = 'blur(80px)';
  for (const [x, y, rr, col] of [
    [400, 300, 360, 'rgba(61,123,255,0.45)'],
    [1500, 760, 420, 'rgba(29,42,58,0.35)'],
    [1300, 200, 260, 'rgba(255,255,255,0.8)'],
    [700, 900, 300, 'rgba(160,190,255,0.5)'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  // desk set: monitor + keyboard silhouettes, minimal
  ctx.fillStyle = 'rgba(29,42,58,0.85)';
  ctx.beginPath();
  ctx.roundRect(620, 330, 680, 400, 18);
  ctx.fill();
  ctx.fillStyle = lin(ctx, 640, 350, 1280, 710, [
    [0, '#3d7bff'],
    [1, '#1d2a3a'],
  ]);
  ctx.beginPath();
  ctx.roundRect(640, 350, 640, 360, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(29,42,58,0.85)';
  ctx.fillRect(930, 730, 60, 90);
  ctx.beginPath();
  ctx.roundRect(840, 815, 240, 18, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(640, 350);
  ctx.lineTo(900, 350);
  ctx.lineTo(760, 710);
  ctx.lineTo(640, 710);
  ctx.closePath();
  ctx.fill();
  grain(ctx, W, H, 0.03, 9);
  await save(c, 'scene-studio.webp');
}

/* ------------------------------------------------------------------ vapor sunset */

async function vaporSunset() {
  const W = 1920;
  const H = 1080;
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = lin(ctx, 0, 0, 0, H * 0.62, [
    [0, '#1b0b3a'],
    [0.6, '#b0307a'],
    [1, '#ff9a5a'],
  ]);
  ctx.fillRect(0, 0, W, H);
  // sun with slits
  const cx = W / 2;
  const cy = H * 0.5;
  {
    const sun = createCanvas(600, 600);
    const sc = sun.getContext('2d');
    sc.beginPath();
    sc.arc(300, 300, 300, 0, Math.PI * 2);
    sc.fillStyle = lin(sc, 0, 0, 0, 600, [
      [0, '#ffe36e'],
      [1, '#ff4fa1'],
    ]);
    sc.fill();
    sc.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 8; i++) sc.fillRect(0, 320 + i * 36, 600, 4 + i * 2.4);
    ctx.save();
    ctx.shadowColor = 'rgba(255,113,206,0.8)';
    ctx.shadowBlur = 80;
    ctx.drawImage(sun, cx - 300, cy - 300);
    ctx.restore();
  }
  // ground
  const hz = H * 0.62;
  ctx.fillStyle = lin(ctx, 0, hz, 0, H, [
    [0, '#2a0b4a'],
    [1, '#0b0420'],
  ]);
  ctx.fillRect(0, hz, W, H - hz);
  ctx.strokeStyle = 'rgba(1,205,254,0.85)';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#01cdfe';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (let i = -30; i <= 30; i++) {
    ctx.moveTo(cx, hz);
    ctx.lineTo(cx + i * 140, H);
  }
  for (let j = 1; j <= 14; j++) {
    const t = Math.pow(j / 14, 2.2);
    ctx.moveTo(0, hz + t * (H - hz));
    ctx.lineTo(W, hz + t * (H - hz));
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  // palm silhouettes
  ctx.fillStyle = '#12052a';
  for (const [px, flip] of [
    [260, 1],
    [1680, -1],
  ] as const) {
    ctx.save();
    ctx.translate(px, hz + 40);
    ctx.scale(flip, 1);
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(10, -260, 40, -460);
    ctx.lineTo(58, -458);
    ctx.quadraticCurveTo(30, -260, 14, 0);
    ctx.fill();
    for (let k = 0; k < 7; k++) {
      ctx.save();
      ctx.translate(48, -460);
      ctx.rotate(-2.6 + k * 0.62);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(110, -40, 220, 30);
      ctx.quadraticCurveTo(110, -10, 0, 12);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  grain(ctx, W, H, 0.05, 13);
  await save(c, 'scene-vapor-sunset.webp');
}

/* ------------------------------------------------------------------ avatars + logo */

function owlMark(ctx: Ctx, cx: number, cy: number, s: number, body: string, eye: string, pupil: string) {
  // ears + head
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.9, cy - s * 0.95);
  ctx.lineTo(cx - s * 0.45, cy - s * 0.55);
  ctx.lineTo(cx + s * 0.45, cy - s * 0.55);
  ctx.lineTo(cx + s * 0.9, cy - s * 0.95);
  ctx.lineTo(cx + s * 0.95, cy + s * 0.2);
  ctx.quadraticCurveTo(cx + s * 0.9, cy + s * 0.95, cx, cy + s * 1.05);
  ctx.quadraticCurveTo(cx - s * 0.9, cy + s * 0.95, cx - s * 0.95, cy + s * 0.2);
  ctx.closePath();
  ctx.fill();
  // eyes
  for (const dx of [-0.42, 0.42]) {
    ctx.fillStyle = eye;
    ctx.beginPath();
    ctx.arc(cx + dx * s, cy - s * 0.12, s * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pupil;
    ctx.beginPath();
    ctx.arc(cx + dx * s, cy - s * 0.12, s * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  // beak
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.13, cy + s * 0.18);
  ctx.lineTo(cx + s * 0.13, cy + s * 0.18);
  ctx.lineTo(cx, cy + s * 0.45);
  ctx.closePath();
  ctx.fill();
}

async function nightowlLogo() {
  const c = createCanvas(512, 512);
  const ctx = c.getContext('2d');
  owlMark(ctx, 256, 270, 200, '#F2F2EE', '#C6FF3D', '#0B0B0C');
  await save(c, 'logo-nightowl.png');
}

async function nightowlAvatar() {
  const c = createCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = lin(ctx, 0, 0, 512, 512, [
    [0, '#1e2230'],
    [1, '#0b0b0c'],
  ]);
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = rad(ctx, 256, 220, 300, [
    [0, 'rgba(198,255,61,0.25)'],
    [1, 'rgba(198,255,61,0)'],
  ]);
  ctx.fillRect(0, 0, 512, 512);
  owlMark(ctx, 256, 280, 150, '#F2F2EE', '#C6FF3D', '#0B0B0C');
  await save(c, 'avatar-nightowl.png');
}

/** Generic avatar placeholder used as template default (no specific creator). */
async function avatarPlaceholder() {
  const c = createCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = lin(ctx, 0, 0, 512, 512, [
    [0, '#3a3a40'],
    [1, '#19191c'],
  ]);
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#8c8c86';
  ctx.beginPath();
  ctx.arc(256, 210, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(256, 500, 190, 170, 0, Math.PI, 0);
  ctx.fill();
  await save(c, 'avatar-placeholder.png');
}

/** Neutral "partner logo" placeholder wordmark (fictional, no real brand). */
async function partnerLogo(name: string, color: string) {
  const c = createCanvas(640, 160);
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(80, 80, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(80, 80, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(80, 54, 60, 52);
  ctx.globalCompositeOperation = 'source-over';
  // wordmark drawn as blocky geometric letters so no font is needed
  ctx.fillStyle = color;
  ctx.font = '700 72px "Space Grotesk"';
  ctx.textBaseline = 'middle';
  ctx.fillText('PARTNER', 168, 84);
  await save(c, name);
}

await partnerLogo('partner-logo-light.png', '#FFFFFF');
await partnerLogo('partner-logo-dark.png', '#1D2A3A');
await creatorCutout('creator-cutout.png', '#2EF2FF', '#FF2E88', ['#1c2130', '#0b0d14']);
await creatorCutout('creator-cutout-warm.png', '#FFC37A', '#FF6A3D', ['#2a211d', '#140f0c']);
await creatorCutout('creator-cutout-mono.png', '#FFFFFF', '#9AA3AE', ['#23262b', '#0e1013']);
await neonCity();
await terrain();
await arena();
await cozyRoom();
await studioSoft();
await vaporSunset();
await nightowlLogo();
await nightowlAvatar();
await avatarPlaceholder();
