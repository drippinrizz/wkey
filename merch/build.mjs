// Renders every design in scene/designs.js to print/<id>.png at full print size.
// Usage: cd merch && npm install && node build.mjs [id ...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const only = process.argv.slice(2);
mkdirSync(`${here}/print`, { recursive: true });
const srv = await serve(here);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
p.on('pageerror', (e) => console.log('page error:', e.message));
await p.goto(`${srv.url}/scene/page.html`);
await p.waitForFunction(() => window.ready);
const ids = only.length ? only : await p.evaluate(async () => (await import('/scene/designs.js')).DESIGNS.map((d) => d.id));
for (const id of ids) {
  const t = Date.now();
  const [w, h, opaque] = await p.evaluate(async (i) => [...(await window.renderDesign(i, 1)), (await import('/scene/designs.js')).DESIGNS.find((d) => d.id === i).opaque], id);
  await p.setViewportSize({ width: w, height: h });
  // full-bleed pieces (poster, mug) ship as high-quality JPEG; garment prints keep transparency
  const shot = opaque ? { path: `${here}/print/${id}.jpg`, type: 'jpeg', quality: 95 } : { path: `${here}/print/${id}.png`, omitBackground: true };
  await p.locator('canvas').screenshot({ ...shot, timeout: 120000 });
  console.log(`${id}: ${w} x ${h}px (${((Date.now() - t) / 1000).toFixed(1)}s)`);
}
await b.close(); srv.close();
