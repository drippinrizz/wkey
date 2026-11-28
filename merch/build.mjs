// Renders every design in render/designs.js to print/<id>.png (transparent, 300 DPI).
// Usage: cd merch && npm install && node build.mjs [id ...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
mkdirSync(`${here}/print`, { recursive: true });
const srv = await serve(here);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
p.on('pageerror', (e) => console.log('page error:', e.message));
await p.goto(`${srv.url}/render/page.html`);
await p.waitForFunction(() => window.ready);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : await p.evaluate(() => window.ids);
for (const id of ids) {
  const [w, h] = await p.evaluate((i) => window.renderDesign(i), id);
  await p.setViewportSize({ width: w, height: h });
  await p.locator('canvas').screenshot({ path: `${here}/print/${id}.png`, omitBackground: true, timeout: 120000 });
  console.log(`${id}: ${w} x ${h}`);
}
await b.close(); srv.close();
