// Renders every design in designs.mjs to:
//   merch/svg/<id>.svg          vector source (needs the fonts in merch/fonts installed to edit)
//   merch/print/<id>.png        transparent PNG, 3 px per design unit (300 DPI at 1 unit = 0.01 in)
//   merch/preview/sheet.png     contact sheet on garment colors
// Usage: node merch/build.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGNS } from './designs.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const font = (f) => `data:font/ttf;base64,${readFileSync(join(here, 'fonts', f)).toString('base64')}`;
const SCALE = 3;

const fontCss = `
@font-face{font-family:'Archivo Black';src:url('${font('Archivo_Black-400.ttf')}')}
@font-face{font-family:'Anton';src:url('${font('Anton-400.ttf')}')}
@font-face{font-family:'Graduate';src:url('${font('Graduate-400.ttf')}')}
@font-face{font-family:'UnifrakturMaguntia';src:url('${font('UnifrakturMaguntia-400.ttf')}')}
@font-face{font-family:'Space Mono';font-weight:400;src:url('${font('Space_Mono-400.ttf')}')}
@font-face{font-family:'Space Mono';font-weight:700;src:url('${font('Space_Mono-700.ttf')}')}
html,body{margin:0;padding:0;background:transparent}svg{display:block}`;

const fontNames = ['Archivo Black', 'Anton', 'Graduate', 'UnifrakturMaguntia', 'Space Mono'];

for (const d of ['svg', 'print', 'preview']) mkdirSync(join(here, d), { recursive: true });

const browser = await chromium.launch();
const loadFonts = (page) =>
  page.evaluate(async (names) => {
    await Promise.all(names.flatMap((n) => [document.fonts.load(`400 40px "${n}"`), document.fonts.load(`700 40px "${n}"`)]));
    await document.fonts.ready;
  }, fontNames);

for (const d of DESIGNS) {
  const svg = d.fn();
  writeFileSync(join(here, 'svg', `${d.id}.svg`), svg);
  const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: SCALE });
  await page.setContent(`<style>${fontCss}</style>${svg}`);
  await loadFonts(page);
  await page.screenshot({ path: join(here, 'print', `${d.id}.png`), omitBackground: true });
  await page.close();
  console.log(`${d.id}: ${w * SCALE} x ${h * SCALE}px`);
}

// Contact sheet
const tiles = DESIGNS.map((d) => `<figure style="background:${d.garment}">${d.fn()}<figcaption>${d.name}</figcaption></figure>`).join('');
const page = await browser.newPage({ viewport: { width: 1500, height: 800 } });
await page.setContent(`<style>${fontCss}
body{background:#888;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:12px;font:14px sans-serif}
figure{margin:0;padding:24px;display:flex;flex-direction:column;align-items:center;justify-content:center}
figure svg{width:100%;height:280px}figcaption{color:#888;margin-top:8px}</style>${tiles}`);
await loadFonts(page);
await page.screenshot({ path: join(here, 'preview', 'sheet.png'), fullPage: true });
await browser.close();
