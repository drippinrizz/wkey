// W Key Club, Members' Collection.
// One-color vector artwork (works for embroidery, screen print and DTG).
// 1 design unit = 0.01 in; build.mjs renders at 3 px/unit = 300 DPI.

export const COLORS = {
  green: '#1E3A2F',   // club green
  cream: '#EFE7D6',   // bone
  purple: '#5B4BB7',  // away kit, from the site's gradient
  ink: '#16201C',
};

// Achievement tiers from the game (script.js), as kit names and numbers.
export const TIERS = [
  ['LIL DUB', '5'],
  ['WARMING WUP', '25'],
  ['LOWERCASE LEGEND', '100'],
  ['WPRESSION SESSION', '250'],
  ['LOOPED UP', '500'],
  ['1000 WAILS', '1000'],
  ['THE WOKE W', '10K'],
  ['THE WHISPERING W', '25K'],
  ['WANDERER', '50K'],
  ['WREFLECTION ETERNAL', '100K'],
  ['DEVOTEE', '250K'],
  ['SHRINE OF THE KEY', '500K'],
  ['APOTHEOSIS', '1M'],
];

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;

const SERIF = 'Libre Caslon Text';
const ATH = 'Big Shoulders Display';

// Keycap in line: skirt, dished top, the two corner bevels, serif W.
export function keyMark(x, y, s, c, o = {}) {
  const sw = s * (o.weight ?? 0.04);
  const tx = x + 0.12 * s, ty = y + 0.07 * s, tw = 0.76 * s, th = 0.68 * s;
  return `<g fill="none" stroke="${c}" stroke-linejoin="round" stroke-linecap="round">
    <rect x="${x + sw / 2}" y="${y + sw / 2}" width="${s - sw}" height="${s - sw}" rx="${0.16 * s}" stroke-width="${sw}"/>
    <rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="${0.11 * s}" stroke-width="${sw * 0.75}"/>
    <path d="M${x + 0.1 * s} ${y + 0.9 * s} L${tx + 0.035 * s} ${ty + th - 0.035 * s} M${x + 0.9 * s} ${y + 0.9 * s} L${tx + tw - 0.035 * s} ${ty + th - 0.035 * s}" stroke-width="${sw * 0.75}" stroke-linecap="butt"/>
  </g>
  <text x="${x + s / 2}" y="${ty + th / 2}" text-anchor="middle" dominant-baseline="central" font-family="${SERIF}" font-weight="700" font-size="${s * 0.44}" fill="${c}">W</text>`;
}

const star = (cx, cy, r, c) => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.42 : r;
    p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${p.join(' ')}" fill="${c}"/>`;
};

// Roundel crest.
export function crest(c, id = 'c') {
  const W = 1000, cx = 500, cy = 500;
  const rt = 352, rb = 392; // text radii (top baseline, bottom baseline)
  return svg(W, W, `
  <defs>
    <path id="${id}t" d="M ${cx - rt},${cy} A ${rt},${rt} 0 0 1 ${cx + rt},${cy}"/>
    <path id="${id}b" d="M ${cx - rb},${cy} A ${rb},${rb} 0 0 0 ${cx + rb},${cy}"/>
  </defs>
  <circle cx="${cx}" cy="${cy}" r="478" fill="none" stroke="${c}" stroke-width="16"/>
  <circle cx="${cx}" cy="${cy}" r="446" fill="none" stroke="${c}" stroke-width="5"/>
  <circle cx="${cx}" cy="${cy}" r="292" fill="none" stroke="${c}" stroke-width="5"/>
  <text font-family="${SERIF}" font-weight="700" font-size="82" letter-spacing="20" fill="${c}" text-anchor="middle"><textPath href="#${id}t" xlink:href="#${id}t" startOffset="50%">W KEY CLUB</textPath></text>
  <text font-family="${SERIF}" font-weight="400" font-size="60" letter-spacing="18" fill="${c}" text-anchor="middle"><textPath href="#${id}b" xlink:href="#${id}b" startOffset="50%">EST. MMXXV</textPath></text>
  ${star(cx - 372, cy, 22, c)}${star(cx + 372, cy, 22, c)}
  ${keyMark(cx - 185, cy - 185, 370, c, { weight: 0.042 })}`);
}

// Cap front: the keycap alone. Embroidery-safe (no hairlines, no small text).
export const capMark = (c) => svg(700, 700, keyMark(50, 50, 600, c, { weight: 0.06 }));

// Wordmark for tonal hoodie embroidery.
export const wordmark = (c) => svg(1400, 260, `
  <text x="700" y="150" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="150" letter-spacing="38" fill="${c}">W KEY CLUB</text>
  <text x="700" y="232" text-anchor="middle" font-family="${SERIF}" font-weight="400" font-size="44" letter-spacing="22" fill="${c}">MEMBERS SINCE MMXXV</text>`);

// Under the back collar.
export const nape = (c) => svg(1000, 140, `
  <text x="500" y="70" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="46" letter-spacing="16" fill="${c}">PRESS W TO CONTINUE</text>
  <line x1="350" y1="104" x2="650" y2="104" stroke="${c}" stroke-width="3"/>`);

// Football-kit front: the in-game power-up as the shirt sponsor.
export const kitFront = (c) => svg(1100, 420, `
  <text x="550" y="250" text-anchor="middle" font-family="${ATH}" font-weight="900" font-size="250" letter-spacing="4" textLength="960" lengthAdjust="spacingAndGlyphs" fill="${c}" transform="translate(0 250) skewX(-10) translate(0 -250)">AUTO CLICK</text>
  <text x="550" y="350" text-anchor="middle" font-family="${ATH}" font-weight="800" font-size="56" letter-spacing="14" fill="${c}">3 W PER SECOND</text>`);

// Kit back: tier name over tier number.
export function kitBack(c, name, num) {
  const nameSize = 120;
  const maxName = 980;
  const fit = name.length * nameSize * 0.48 > maxName ? ` textLength="${maxName}" lengthAdjust="spacingAndGlyphs"` : '';
  const size = Math.min(860, Math.round(1000 / (0.47 * num.length)));
  return svg(1100, 300 + Math.round(size * 0.9), `
  <text x="550" y="170" text-anchor="middle" font-family="${ATH}" font-weight="800" font-size="${nameSize}" letter-spacing="8" fill="${c}"${fit}>${name}</text>
  <text x="550" y="${270 + Math.round(size * 0.9)}" text-anchor="middle" font-family="${ATH}" font-weight="900" font-size="${size}" fill="${c}">${num}</text>`);
}

// A custom W keycap legend (for keycap print-on-demand).
export const keycapLegend = (c) => svg(600, 600, `<text x="300" y="320" text-anchor="middle" dominant-baseline="central" font-family="${SERIF}" font-weight="700" font-size="360" fill="${c}">W</text>`);

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// Every print file: [file name, svg, note]
export function files() {
  const C = COLORS;
  const out = [
    ['crest-green', crest(C.green, 'g'), 'Crest, club green. Left chest 3.5 in on cream/white.'],
    ['crest-cream', crest(C.cream, 'k'), 'Crest, cream. Left chest 3.5 in on green/black/purple.'],
    ['cap-cream', capMark(C.cream), 'Cap front embroidery, 2.25 in, cream thread on green cap.'],
    ['cap-green', capMark(C.green), 'Cap front embroidery, 2.25 in, green thread on cream cap.'],
    ['wordmark-cream', wordmark(C.cream), 'Hoodie chest, 4 in, tonal embroidery or puff print.'],
    ['nape-green', nape(C.green), 'Back of tee below collar, 3 in.'],
    ['nape-cream', nape(C.cream), 'Back of tee below collar, 3 in.'],
    ['kit-front-cream', kitFront(C.cream), 'Kit front sponsor, 10 in wide, center chest.'],
    ['keycap-legend-green', keycapLegend(C.green), 'Legend for a custom cream keycap.'],
  ];
  for (const [name, num] of TIERS) out.push([`kit-back-${slug(name)}`, kitBack(C.cream, name, num), `Kit back, 11 in wide: ${name} ${num}.`]);
  return out;
}
