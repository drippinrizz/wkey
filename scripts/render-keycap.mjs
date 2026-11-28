// Renders the WKeyClub W keycap (three.js, headless Chromium) to transparent PNGs in apps/web/public/brand.
// Usage: node scripts/render-keycap.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root) || !fs.existsSync(p)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/scripts/keycap/keycap.html`);
await page.waitForFunction(() => window.ready === true);
const out = await page.evaluate(() => window.renderAll());
const dir = path.join(root, 'apps/web/public/brand');
fs.mkdirSync(dir, { recursive: true });
for (const [name, url] of Object.entries(out)) {
  fs.writeFileSync(path.join(dir, `keycap-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', `keycap-${name}.png`);
}
await browser.close();
server.close();
