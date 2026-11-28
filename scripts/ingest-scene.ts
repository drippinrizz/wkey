/**
 * Ingests a rendered/photographic scene plate into the template sample set.
 *
 *   npx tsx scripts/ingest-scene.ts <input-image> <output-name> [--grade cyberpunk]
 *
 * - center-crops to 16:9, resizes to 1920x1080
 * - optional palette grade so the plate sits with a style's colors
 * - writes apps/web/public/template-assets/samples/<output-name>.webp
 */
import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve(import.meta.dirname, '../apps/web/public/template-assets/samples');
const [input, name, ...rest] = process.argv.slice(2);
if (!input || !name) {
  console.error('usage: npx tsx scripts/ingest-scene.ts <input-image> <output-name> [--grade cyberpunk]');
  process.exit(1);
}
const grade = rest[rest.indexOf('--grade') + 1];

const W = 1920;
const H = 1080;
const img = await loadImage(fs.readFileSync(input));
const c = createCanvas(W, H);
const ctx = c.getContext('2d');
const r = Math.max(W / img.width, H / img.height);
ctx.drawImage(img, (W - img.width * r) / 2, (H - img.height * r) / 2, img.width * r, img.height * r);

if (grade === 'cyberpunk') {
  // nudge the plate toward the style palette: cool shadows, magenta horizon bloom
  ctx.globalCompositeOperation = 'soft-light';
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(10,6,20,0.55)');
  g.addColorStop(0.65, 'rgba(255,46,136,0.18)');
  g.addColorStop(1, 'rgba(10,6,20,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
}

fs.mkdirSync(OUT, { recursive: true });
const buf = await c.encode('webp', 84);
fs.writeFileSync(path.join(OUT, `${name}.webp`), buf);
console.log(`${name}.webp  ${(buf.length / 1024).toFixed(0)} KB  (${img.width}x${img.height} -> ${W}x${H})`);
