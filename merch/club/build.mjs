// Renders club/designs.mjs to print/*.png (transparent, 300 DPI).
// Usage: node merch/club/build.mjs
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { files } from './designs.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const font = (f) => `data:font/ttf;base64,${readFileSync(join(root, 'fonts', f)).toString('base64')}`;
export const FONT_CSS = `
@font-face{font-family:'Libre Caslon Text';font-weight:400;src:url('${font('LibreCaslonText-400.ttf')}')}
@font-face{font-family:'Libre Caslon Text';font-weight:700;src:url('${font('LibreCaslonText-700.ttf')}')}
@font-face{font-family:'Big Shoulders Display';font-weight:800;src:url('${font('BigShouldersDisplay-800.ttf')}')}
@font-face{font-family:'Big Shoulders Display';font-weight:900;src:url('${font('BigShouldersDisplay-900.ttf')}')}
html,body{margin:0;background:transparent}svg{display:block}`;
const out = join(root, 'print');
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
for (const [name, svg] of files()) {
  writeFileSync(join(root, 'svg', `${name}.svg`), svg);
  const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 3 });
  await p.setContent(`<style>${FONT_CSS}</style>${svg}`);
  await p.evaluate(async () => { for (const f of ['400 40px "Libre Caslon Text"', '700 40px "Libre Caslon Text"', '800 40px "Big Shoulders Display"', '900 40px "Big Shoulders Display"', 'italic 900 40px "Big Shoulders Display"']) await document.fonts.load(f); });
  await p.screenshot({ path: join(out, `${name}.png`), omitBackground: true });
  await p.close();
  console.log(`${name}: ${w * 3} x ${h * 3}`);
}
await b.close();
