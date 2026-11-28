// Builds merch/lookbook.html: every design on a garment mockup.
// Usage: node merch/lookbook.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGNS, ACHIEVEMENTS } from './designs.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const byId = Object.fromEntries(DESIGNS.map((d) => [d.id, d]));

const inner = (id) => {
  const s = byId[id].fn();
  const vb = s.match(/viewBox="([^"]+)"/)[1];
  return { vb, body: s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') };
};
const place = (id, x, y, w, h, align = 'xMidYMin') => {
  const { vb, body } = inner(id);
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}" preserveAspectRatio="${align} meet">${body}</svg>`;
};
const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
};

const TEE = 'M330 40 Q500 110 670 40 L860 110 L990 330 L840 400 L800 340 L800 1060 Q500 1080 200 1060 L200 340 L160 400 L10 330 L140 110 Z';
const CREW = 'M330 40 Q500 110 670 40 L860 110 L960 900 L860 925 L800 390 L800 1060 Q500 1080 200 1060 L200 390 L140 925 L40 900 L140 110 Z';

function tee(color, art, { path = TEE, back = false } = {}) {
  const edge = shade(color, color === '#121016' ? 40 : -40);
  const collar = back ? 'M330 40 Q500 80 670 40' : 'M330 40 Q500 150 670 40';
  return `<svg viewBox="0 0 1000 1100" role="img"><path d="${path}" fill="${color}" stroke="${edge}" stroke-width="6" stroke-linejoin="round"/>
  <path d="${collar}" fill="none" stroke="${edge}" stroke-width="14" stroke-linecap="round"/>${art}</svg>`;
}
function hat(color, art) {
  const edge = shade(color, 40);
  return `<svg viewBox="0 0 1000 760" role="img">
  <path d="M150 540 Q150 120 500 110 Q850 120 850 540 Z" fill="${color}" stroke="${edge}" stroke-width="6"/>
  <path d="M500 112 L500 300" stroke="${edge}" stroke-width="5"/>
  <circle cx="500" cy="116" r="16" fill="${color}" stroke="${edge}" stroke-width="5"/>
  <path d="M110 540 Q500 610 890 540 Q930 640 500 700 Q70 640 110 540 Z" fill="${color}" stroke="${edge}" stroke-width="6"/>${art}</svg>`;
}
function tote(color, art) {
  const edge = shade(color, -45);
  return `<svg viewBox="0 0 1000 1100" role="img">
  <path d="M330 320 Q330 80 500 80 Q670 80 670 320" fill="none" stroke="${edge}" stroke-width="34"/>
  <rect x="150" y="300" width="700" height="770" rx="10" fill="${color}" stroke="${edge}" stroke-width="6"/>${art}</svg>`;
}
function stickerCard(art) {
  return `<svg viewBox="0 0 1000 1000" role="img">${art}</svg>`;
}

const mockups = {
  'club-key': () => tee('#121016', place('club-key', 590, 230, 120, 120)),
  lockup: () => tee('#121016', place('lockup', 290, 230, 420, 200), { path: CREW }),
  'only-forward': () => tee('#121016', place('only-forward', 310, 200, 380, 520)),
  'loop-tour': () => tee('#121016', place('loop-tour', 305, 150, 390, 560), { back: true }),
  'key-presses-you': () => tee('#121016', place('key-presses-you', 305, 190, 390, 520)),
  collegiate: () => tee('#B9B8BD', place('collegiate', 300, 220, 400, 320), { path: CREW }),
  wall: () => tote('#E9E1CE', place('wall', 250, 380, 500, 560)),
  'w-about-it': () => tee('#F7F7F5', place('w-about-it', 300, 230, 400, 200)),
  'higher-self': () => tee('#F7F7F5', place('higher-self', 300, 230, 400, 230)),
  hat: () => hat('#121016', place('hat', 330, 330, 340, 150, 'xMidYMid')),
  sticker: () => stickerCard(place('sticker', 120, 120, 760, 760, 'xMidYMid')),
};

const tint = { '#121016': 'var(--panel-dark)', '#B9B8BD': 'var(--panel)', '#E9E1CE': 'var(--panel)', '#F7F7F5': 'var(--panel)', '#7B5CE0': 'var(--panel-violet)' };

const meta = {
  'club-key': ['Black tee', 'Left chest, 3.5 in', 'Front of the tour tee, and the mark for everything else.'],
  lockup: ['Black crewneck or hoodie', 'Center chest, 10 in', 'Store banner and social avatar too.'],
  'only-forward': ['Black tee', 'Front, 12 in', 'WASD, minus the letters you will never need.'],
  'loop-tour': ['Black tee', 'Back, 12 × 16 in', `All ${ACHIEVEMENTS.length} achievements as tour stops. Club Key on the front.`],
  'key-presses-you': ['Black tee or hoodie', 'Front, 12 in', 'The 50,000 W achievement, as a devotional seal.'],
  collegiate: ['Heather grey crewneck', 'Front, 11 in', 'Dept. of Repetition, est. 2025.'],
  wall: ['Natural canvas tote', 'Front, 11 in', '209 lowercase w. One capital.'],
  'w-about-it': ['White tee', 'Front, 11 in', 'The 250 W achievement line, with a blinking cursor.'],
  'higher-self': ['White tee', 'Front, 11 in', 'The 100,000 W toast, straight from the game.'],
  hat: ['Black dad hat', 'Front embroidery, 4 in', 'Two thread colors. No small text, so it stitches clean.'],
  sticker: ['Die-cut vinyl sticker', '3 × 3 in', 'The white border is the cut line.'],
};

const lineup = [
  ['Launch drop', ['loop-tour', 'club-key', 'only-forward', 'key-presses-you', 'hat', 'sticker']],
  ['Next wave', ['collegiate', 'wall', 'w-about-it', 'higher-self', 'lockup']],
];

const card = (id) => {
  const d = byId[id];
  const [garment, placement, note] = meta[id];
  const svg = d.fn();
  const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
  return `<article class="card">
  <div class="stage" style="background:${tint[d.garment]}">${mockups[id]()}</div>
  <div class="info">
    <h3>${d.name}</h3>
    <p class="note">${note}</p>
    <dl>
      <div><dt>Product</dt><dd>${garment}</dd></div>
      <div><dt>Placement</dt><dd>${placement}</dd></div>
      <div><dt>Print file</dt><dd><code>merch/print/${id}.png</code><span class="px">${w * 3} × ${h * 3} px</span></dd></div>
    </dl>
  </div>
</article>`;
};

const html = `<title>W Key Club Merch</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Archivo+Black&family=Graduate&family=Inter:wght@400;500;600&family=Space+Mono:wght@400;700&family=UnifrakturMaguntia&display=swap">
<style>
/* Layout: one wide keyboard-row header, then a grid of product cards grouped by drop. */
:root {
  --bg: #F4F3F8; --fg: #17151F; --muted: #5E5A70; --line: #DDDAE8;
  --panel: #E7E5EF; --panel-dark: #2A2734; --panel-violet: #DCD3FA;
  --accent: #6A4FD6; --gold: #B8860B; --surface: #FFFFFF;
  --display: 'Archivo Black', 'Arial Black', system-ui, sans-serif;
  --body: 'Inter', system-ui, sans-serif;
  --mono: 'Space Mono', ui-monospace, monospace;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
  --bg: #121016; --fg: #F3EEDF; --muted: #A49FB5; --line: #2C2936;
  --panel: #23202C; --panel-dark: #1B1922; --panel-violet: #2B2342;
  --accent: #9C85F2; --gold: #F2C14E; --surface: #1A1821; color-scheme: dark } }
:root[data-theme="dark"] {
  --bg: #121016; --fg: #F3EEDF; --muted: #A49FB5; --line: #2C2936;
  --panel: #23202C; --panel-dark: #1B1922; --panel-violet: #2B2342;
  --accent: #9C85F2; --gold: #F2C14E; --surface: #1A1821; color-scheme: dark }
body { background: var(--bg); color: var(--fg); font: 15px/1.55 var(--body); }
.wrap { max-width: 1200px; margin: 0 auto; padding-block: 40px 80px;
  padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
header { display: grid; grid-template-columns: auto 1fr; gap: 28px; align-items: center; margin-bottom: 40px; }
header .mark { width: 120px; }
header .mark svg { width: 100%; height: auto; display: block; }
.eyebrow { font: 700 12px var(--mono); letter-spacing: .16em; text-transform: uppercase; color: var(--accent); margin: 0 0 6px; }
h1 { font: 400 clamp(34px, 6vw, 64px)/1 var(--display); letter-spacing: -.02em; margin: 0 0 12px; text-wrap: balance; }
.lede { max-width: 62ch; color: var(--muted); margin: 0; }
h2 { font: 700 13px var(--mono); letter-spacing: .14em; text-transform: uppercase; margin: 48px 0 16px; padding-bottom: 10px; border-bottom: 1px solid var(--line); display: flex; justify-content: space-between; gap: 12px; }
h2 span { color: var(--muted); font-weight: 400; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 20px; }
.card { background: var(--surface); border: 1px solid var(--line); border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; min-width: 0; }
.stage { aspect-ratio: 1 / 1; display: grid; place-items: center; padding: 22px; max-width: 100%; }
.stage svg { width: 100%; height: 100%; }
.info { padding: 16px 18px 18px; display: grid; gap: 8px; }
h3 { font: 400 20px/1.15 var(--display); margin: 0; letter-spacing: -.01em; }
.note { margin: 0; color: var(--muted); }
dl { margin: 6px 0 0; display: grid; gap: 4px; font-size: 13px; }
dl div { display: grid; grid-template-columns: 82px 1fr; gap: 8px; }
dt { color: var(--muted); font: 400 11px/1.9 var(--mono); text-transform: uppercase; letter-spacing: .08em; }
dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
code { font: 12px var(--mono); }
.px { display: block; color: var(--muted); font: 11px var(--mono); }
.plan { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr)); gap: 20px; }
.plan section { background: var(--surface); border: 1px solid var(--line); border-radius: 6px; padding: 20px 22px; min-width: 0; }
.plan h4 { font: 400 18px var(--display); margin: 0 0 8px; }
.plan p, .plan li { color: var(--muted); }
.plan ol { margin: 0; padding-left: 20px; display: grid; gap: 6px; }
.plan strong { color: var(--fg); font-weight: 600; }
.palette { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
.chip { display: flex; align-items: center; gap: 8px; font: 12px var(--mono); }
.chip i { width: 22px; height: 22px; border-radius: 4px; border: 1px solid var(--line); display: block; }
@media (max-width: 560px) { header { grid-template-columns: 1fr; } header .mark { width: 84px; } }
</style>
<div class="wrap">
<header>
  <div class="mark">${byId['club-key'].fn()}</div>
  <div>
    <p class="eyebrow">Drop 001 · 11 designs · print-ready</p>
    <h1>W Key Club Merch</h1>
    <p class="lede">Built from the game's own lore: the keycap, the achievement ladder from Lil Dub to Apotheosis of Dub, and the line every 50,000 W player already knows. Every file is a transparent 300 DPI PNG, sized for standard print-on-demand print areas.</p>
  </div>
</header>

${lineup.map(([title, ids]) => `<h2>${title}<span>${ids.length} items</span></h2><div class="grid">${ids.map(card).join('')}</div>`).join('')}

<h2>Getting it live<span>fulfillment</span></h2>
<div class="plan">
  <section>
    <h4>Fastest: Fourthwall</h4>
    <p>A free hosted shop with print-on-demand built in. They print, ship, take payment and handle returns. No inventory and no upfront cost. Link it from wkeyclub.com and the Discord.</p>
  </section>
  <section>
    <h4>More control: Printful</h4>
    <p>Same no-inventory model with a wider catalog and good embroidery. Connect it to a Shopify store (or Etsy) when you want the shop at shop.wkeyclub.com.</p>
  </section>
  <section>
    <h4>Launch steps</h4>
    <ol>
      <li>Create the store and pick blanks: <strong>Bella+Canvas 3001</strong> tees, <strong>Gildan 18000</strong> crew, a cotton dad hat.</li>
      <li>Upload each <code>merch/print/*.png</code> at the placement on its card.</li>
      <li>Order one sample of each launch item before announcing.</li>
      <li>Ship the launch drop first. Hold the next wave for a second announcement.</li>
    </ol>
  </section>
  <section>
    <h4>Ink colors</h4>
    <p>Six colors, all from the site and the achievement toasts.</p>
    <div class="palette">
      ${[['Ink', '#15131C'], ['Keycap', '#F3EEDF'], ['Skirt', '#D6CDB6'], ['Violet', '#7B5CE0'], ['Gold', '#F2C14E'], ['Ghost', '#4A4560']].map(([n, c]) => `<span class="chip"><i style="background:${c}"></i>${n} ${c}</span>`).join('')}
    </div>
  </section>
</div>
</div>`;

writeFileSync(join(here, 'lookbook.html'), html);
console.log('wrote merch/lookbook.html', (html.length / 1024).toFixed(0) + 'KB');
