/**
 * Renders the branded "Browse by style" tiles for the homepage.
 *
 *   npx tsx scripts/render-style-tiles.ts
 *
 * One 1280×800 (16:10) webp per catalog style, written to apps/web/public/previews/styles/<key>.webp.
 * Each tile composites that style's real stream-screens and thumbnail previews (already rendered by
 * render-previews.ts) on the site's ink backdrop, with a glow tinted by the style's swatch, so every
 * style card is branded and reads at a glance. Run AFTER render-previews.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { STYLES } from '../packages/templates/src/styles';
import { CATALOG } from '../packages/templates/src/catalog/index';

const ROOT = path.resolve(import.meta.dirname, '..');
const PREVIEWS = path.join(ROOT, 'apps/web/public/previews');
const OUT = path.join(PREVIEWS, 'styles');

const W = 1280;
const H = 800;
const INK = '#0B0B0C';

type Ctx = ReturnType<ReturnType<typeof createCanvas>['getContext']>;

function backdrop(ctx: Ctx, accent: string) {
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
  const g = ctx.createRadialGradient(W * 0.6, H * 0.35, 0, W * 0.6, H * 0.35, W * 0.6);
  const r = parseInt(accent.slice(1, 3), 16);
  const gc = parseInt(accent.slice(3, 5), 16);
  const b = parseInt(accent.slice(5, 7), 16);
  g.addColorStop(0, `rgba(${r},${gc},${b},0.2)`);
  g.addColorStop(1, `rgba(${r},${gc},${b},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function placeCard(ctx: Ctx, img: Awaited<ReturnType<typeof loadImage>>, cx: number, cy: number, w: number, rot: number) {
  const h = (w * img.height) / img.width;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 14);
  ctx.fillStyle = '#000';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const s of STYLES) {
    const own = CATALOG.templates.filter((t) => t.style === s.key);
    const screens = own.find((t) => t.kind === 'stream-screen');
    const thumb = own.find((t) => t.kind === 'thumbnail');
    const srcs = [screens, thumb].filter(Boolean).map((t) => path.join(PREVIEWS, `${t!.id}.webp`));
    const imgs = [];
    for (const p of srcs) if (fs.existsSync(p)) imgs.push(await loadImage(fs.readFileSync(p)));
    if (!imgs.length) {
      console.warn(`skip ${s.key}: no previews found (run render-previews.ts first)`);
      continue;
    }
    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');
    backdrop(ctx, s.swatch[1]);
    if (imgs.length > 1) {
      placeCard(ctx, imgs[0], W * 0.42, H * 0.47, 760, -2.5);
      placeCard(ctx, imgs[1], W * 0.74, H * 0.62, 520, 3);
    } else {
      placeCard(ctx, imgs[0], W / 2, H * 0.48, 880, -1.5);
    }
    // swatch dots, bottom left
    s.swatch.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(96 + i * 64, H - 88, 22, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,242,238,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    const file = path.join(OUT, `${s.key}.webp`);
    fs.writeFileSync(file, await c.encode('webp', 86));
    console.log(path.relative(ROOT, file));
  }
}

await main();
