/**
 * Renders the branded "Shop by what you need" category tiles for the homepage.
 *
 *   npx tsx scripts/render-category-tiles.ts
 *
 * One 1280×800 (16:10) webp per shop category, written to apps/web/public/previews/categories/<slug>.webp.
 * Drawn in the site brand (ink, bone, volt + hairline grid, same system as og.png): a single big motif
 * per category so each card reads at a glance, instead of a random product preview.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { registerNodeFonts } from '../packages/renderer/src/node';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'apps/web/public');
const OUT = path.join(PUBLIC, 'previews/categories');

const W = 1280;
const H = 800;
const INK = '#0B0B0C';
const INK_2 = '#17171A';
const BONE = '#F2F2EE';
const MUTE = '#8C8C86';
const VOLT = '#C6FF3D';
const VOLT_DIM = '#8FC21F';

type Ctx = ReturnType<ReturnType<typeof createCanvas>['getContext']>;

function backdrop(ctx: Ctx, glowX = W * 0.72, glowY = H * 0.3) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(242,242,238,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 64) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
  }
  for (let y = 0; y <= H; y += 64) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
  }
  ctx.stroke();
  const g = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, W * 0.55);
  g.addColorStop(0, 'rgba(198,255,61,0.14)');
  g.addColorStop(1, 'rgba(198,255,61,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Small volt chip with ink text, bottom-left brand tag. */
function chip(ctx: Ctx, label: string, x: number, y: number) {
  ctx.font = '800 26px "Inter Tight"';
  const w = ctx.measureText(label).width + 44;
  ctx.fillStyle = VOLT;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 52, 26);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 22, y + 28);
  return w;
}

function roundedPanel(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, lineWidth = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/** Head-and-shoulders silhouette inside a clipped box (webcam feed stand-in). */
function silhouette(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#26262B');
  g.addColorStop(1, '#101014');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#3C3C44';
  const cx = x + w / 2;
  ctx.beginPath();
  ctx.arc(cx, y + h * 0.42, h * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, y + h * 1.06, w * 0.34, h * 0.52, 0, Math.PI, 0);
  ctx.fill();
  ctx.restore();
}

/** L-shaped corner brackets around a box. */
function brackets(ctx: Ctx, x: number, y: number, w: number, h: number, len: number, t: number, color: string) {
  ctx.fillStyle = color;
  for (const [bx, by, sx, sy] of [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ] as const) {
    ctx.fillRect(sx > 0 ? bx : bx - len, sy > 0 ? by : by - t, len, t);
    ctx.fillRect(sx > 0 ? bx : bx - t, sy > 0 ? by : by - len, t, len);
  }
}

/* ------------------------------------------------------------------ tiles */

/** Overlays and stream screens: a 16:9 screen with HUD brackets, a webcam box and a LIVE chip. */
function tileStreamEssentials(ctx: Ctx) {
  backdrop(ctx);
  const sx = 170;
  const sy = 110;
  const sw = 940;
  const sh = 530;
  roundedPanel(ctx, sx, sy, sw, sh, 14, INK_2, 'rgba(242,242,238,0.35)', 3);
  brackets(ctx, sx - 26, sy - 26, sw + 52, sh + 52, 70, 8, VOLT);
  // webcam box, bottom right of the screen
  const cw = 300;
  const ch = 225;
  const cx = sx + sw - cw - 36;
  const cy = sy + sh - ch - 36;
  silhouette(ctx, cx, cy, cw, ch);
  ctx.strokeStyle = VOLT;
  ctx.lineWidth = 6;
  ctx.strokeRect(cx, cy, cw, ch);
  // LIVE chip on the screen
  ctx.fillStyle = VOLT;
  ctx.beginPath();
  ctx.arc(sx + 58, sy + 56, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '800 30px "Inter Tight"';
  ctx.fillStyle = BONE;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE', sx + 82, sy + 58);
  // lower-third bar
  roundedPanel(ctx, sx + 36, sy + sh - 92, 380, 56, 10, 'rgba(198,255,61,0.16)', VOLT, 2);
  ctx.fillStyle = VOLT;
  ctx.font = '400 34px "Anton"';
  ctx.fillText('STARTING SOON', sx + 60, sy + sh - 63);
  chip(ctx, 'OVERLAYS + SCREENS', 64, H - 120);
}

/** Thumbnails and end cards: fanned 16:9 cards with a big play button. */
function tileContentCreation(ctx: Ctx) {
  backdrop(ctx, W * 0.5, H * 0.35);
  const cw = 620;
  const ch = 350;
  const cx = W / 2;
  const cy = H / 2 - 40;
  const card = (rot: number, fill: string, dy: number) => {
    ctx.save();
    ctx.translate(cx, cy + dy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    ctx.beginPath();
    ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 18);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  };
  card(-7, '#2A2A30', 36);
  card(6, '#3A3A42', 18);
  card(0, VOLT, 0);
  // generic circular play button on the volt card (not a platform mark)
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = VOLT;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy - 34);
  ctx.lineTo(cx + 40, cy);
  ctx.lineTo(cx - 20, cy + 34);
  ctx.closePath();
  ctx.fill();
  // duration badge, the YouTube corner
  roundedPanel(ctx, cx + cw / 2 - 120, cy + ch / 2 - 64, 96, 44, 8, 'rgba(11,11,12,0.85)');
  ctx.fillStyle = BONE;
  ctx.font = '700 26px "Inter Tight"';
  ctx.textAlign = 'center';
  ctx.fillText('12:04', cx + cw / 2 - 72, cy + ch / 2 - 41);
  ctx.textAlign = 'left';
  chip(ctx, 'THUMBNAILS + END CARDS', 64, H - 120);
}

/** Brand kits: an Aa specimen card + color chips tied with a volt bundle band. */
function tileCreatorBranding(ctx: Ctx) {
  backdrop(ctx, W * 0.35, H * 0.3);
  // specimen card
  ctx.save();
  ctx.translate(500, 380);
  ctx.rotate(-0.05);
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  ctx.beginPath();
  ctx.roundRect(-230, -230, 460, 460, 22);
  ctx.fillStyle = BONE;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = INK;
  ctx.font = '400 230px "Anton"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Aa', 0, 10);
  ctx.restore();
  // color chip stack
  const chips = [VOLT, '#FF00AA', '#2EF2FF', '#F2F2EE'];
  chips.forEach((c, i) => {
    ctx.save();
    ctx.translate(840, 190 + i * 110);
    ctx.rotate(0.06);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.beginPath();
    ctx.roundRect(0, 0, 260, 88, 14);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.restore();
  });
  // bundle band across everything
  ctx.save();
  ctx.translate(W / 2, 480);
  ctx.rotate(-0.1);
  ctx.fillStyle = VOLT;
  ctx.fillRect(-640, -34, 1280, 68);
  ctx.fillStyle = INK;
  ctx.font = '400 40px "Anton"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ONE STYLE · EVERY TEMPLATE', 0, 2);
  ctx.restore();
  chip(ctx, 'BRAND KITS', 64, H - 120);
}

/** Sponsorship: a letter page with text lines and a rising volt bar chart + star seal. */
function tileBusiness(ctx: Ctx) {
  backdrop(ctx, W * 0.68, H * 0.32);
  // page
  const px = 420;
  const py = 90;
  const pw = 440;
  const ph = 600;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  roundedPanel(ctx, px, py, pw, ph, 14, BONE);
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '400 44px "Anton"';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MEDIA KIT', px + 44, py + 92);
  ctx.fillStyle = MUTE;
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 44, py + 130 + i * 30, pw - 88 - (i % 2) * 70, 10);
  // bar chart on the page
  const bars = [90, 150, 230];
  bars.forEach((bh, i) => {
    ctx.fillStyle = i === bars.length - 1 ? VOLT_DIM : '#C9C9C2';
    ctx.fillRect(px + 60 + i * 110, py + ph - 70 - bh, 72, bh);
  });
  ctx.fillStyle = VOLT_DIM;
  // seal badge overlapping the page
  const bx = px + pw - 30;
  const by = py + 120;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = VOLT;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = i % 2 ? 92 : 108;
    const x = bx + Math.cos(a) * r;
    const y = by + Math.sin(a) * r;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '400 46px "Anton"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RATE', bx, by - 20);
  ctx.fillText('CARD', bx, by + 28);
  chip(ctx, 'SPONSORSHIP', 64, H - 120);
}

/** OBS widgets: a countdown pill, a goal bar and a ticker row. */
function tileWidgets(ctx: Ctx) {
  backdrop(ctx, W * 0.5, H * 0.3);
  // countdown pill
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  roundedPanel(ctx, W / 2 - 300, 120, 600, 170, 85, INK_2, 'rgba(242,242,238,0.3)', 3);
  ctx.restore();
  ctx.fillStyle = BONE;
  ctx.font = '400 110px "Anton"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('05:00', W / 2 + 36, 209);
  ctx.fillStyle = VOLT;
  ctx.beginPath();
  ctx.arc(W / 2 - 210, 205, 26, 0, Math.PI * 2);
  ctx.fill();
  // goal bar
  const gx = W / 2 - 340;
  const gy = 370;
  const gw = 680;
  roundedPanel(ctx, gx, gy, gw, 76, 38, 'rgba(242,242,238,0.12)');
  ctx.fillStyle = VOLT;
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw * 0.62, 76, 38);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '800 34px "Inter Tight"';
  ctx.textAlign = 'left';
  ctx.fillText('SUB GOAL', gx + 36, gy + 39);
  ctx.fillStyle = BONE;
  ctx.textAlign = 'right';
  ctx.fillText('31 / 50', gx + gw - 32, gy + 39);
  // ticker row
  const ty = 530;
  roundedPanel(ctx, W / 2 - 420, ty, 840, 64, 12, 'rgba(242,242,238,0.08)');
  ctx.fillStyle = MUTE;
  ctx.font = '700 28px "Inter Tight"';
  ctx.textAlign = 'left';
  ctx.fillText('new follower: nightowl   ·   thanks for the sub!   ·   goal 62%', W / 2 - 384, ty + 33);
  chip(ctx, 'OBS WIDGETS', 64, H - 120);
}

/* ------------------------------------------------------------------ main */

const TILES: Record<string, (ctx: Ctx) => void> = {
  'stream-essentials': tileStreamEssentials,
  'content-creation': tileContentCreation,
  'creator-branding': tileCreatorBranding,
  business: tileBusiness,
  widgets: tileWidgets,
};

async function main() {
  registerNodeFonts(path.join(PUBLIC, 'fonts'));
  fs.mkdirSync(OUT, { recursive: true });
  for (const [slug, draw] of Object.entries(TILES)) {
    const c = createCanvas(W, H);
    draw(c.getContext('2d'));
    const file = path.join(OUT, `${slug}.webp`);
    fs.writeFileSync(file, await c.encode('webp', 88));
    console.log(path.relative(ROOT, file));
  }
}

await main();
