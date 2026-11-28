// W Key Club merch designs.
// Each design is an SVG drawn in "print units" (1 unit = 1/100 inch),
// rendered to a transparent PNG at 300 DPI by build.mjs.

export const C = {
  ink: '#15131C',      // near-black with a purple bias
  cream: '#F3EEDF',    // keycap top
  side: '#D6CDB6',     // keycap skirt
  purple: '#7B5CE0',   // site gradient, pushed for print
  violet: '#764BA2',   // site gradient end
  gold: '#F2C14E',     // achievement gold
  ghost: '#4A4560',    // dimmed keys on dark garments
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// A keycap seen from slightly above: skirt + dished top face.
export function keycap(x, y, s, o = {}) {
  const ink = o.ink ?? C.ink;
  const top = o.top ?? C.cream;
  const side = o.side ?? C.side;
  const letter = o.letter ?? 'W';
  const letterFill = o.letterFill ?? ink;
  const sw = s * (o.stroke ?? 0.035);
  const tx = x + 0.11 * s, ty = y + 0.055 * s, tw = 0.78 * s, th = 0.72 * s;
  const halo = o.halo
    ? `<rect x="${x - o.halo}" y="${y - o.halo}" width="${s + 2 * o.halo}" height="${s + 2 * o.halo}" rx="${0.17 * s + o.halo}" fill="${o.haloFill ?? '#FFFFFF'}"/>`
    : '';
  const dashed = o.dashed ? ` stroke-dasharray="${s * 0.06} ${s * 0.045}"` : '';
  const fills = o.outline
    ? { side: 'none', top: 'none' }
    : { side, top };
  return `<g>
  ${halo}
  <rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${0.17 * s}" fill="${fills.side}" stroke="${ink}" stroke-width="${sw}"${dashed}/>
  ${o.outline ? '' : `<line x1="${x + 0.07 * s}" y1="${y + s - 0.07 * s}" x2="${tx + 0.035 * s}" y2="${ty + th - 0.035 * s}" stroke="${ink}" stroke-width="${sw * 0.7}" stroke-linecap="round"/>
  <line x1="${x + s - 0.07 * s}" y1="${y + s - 0.07 * s}" x2="${tx + tw - 0.035 * s}" y2="${ty + th - 0.035 * s}" stroke="${ink}" stroke-width="${sw * 0.7}" stroke-linecap="round"/>`}
  <rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="${0.12 * s}" fill="${fills.top}" stroke="${ink}" stroke-width="${sw * 0.8}"${dashed}/>
  <text x="${x + s / 2}" y="${ty + th * 0.53}" text-anchor="middle" dominant-baseline="central" font-family="Archivo Black" font-size="${s * (o.letterSize ?? 0.46)}" fill="${letterFill}">${esc(letter)}</text>
  ${o.tag ? `<text x="${x + s / 2}" y="${ty + th - 0.055 * s}" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="${s * 0.05}" fill="${ink}" opacity="0.45">${esc(o.tag)}</text>` : ''}
</g>`;
}

// The 13 achievements from script.js, in order.
export const ACHIEVEMENTS = [
  [5, 'Lil Dub'],
  [25, 'Warming Wup'],
  [100, 'Lowercase Legend'],
  [250, 'Wpression Session'],
  [500, 'Looped Up'],
  [1000, '1000 Wails'],
  [10000, 'The Woke W'],
  [25000, 'The Whispering W'],
  [50000, 'Wanderer of the Wastes'],
  [100000, 'Wreflection Eternal'],
  [250000, 'Devotee of the Infinite Loop'],
  [500000, 'Shrine of the Key'],
  [1000000, 'Apotheosis of Dub'],
];

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;

// ---------------------------------------------------------------------------

function clubKey() {
  const w = 1000, h = 1000;
  return svg(w, h, keycap(60, 60, 880, { tag: 'wKeyClub' }));
}

function lockup() {
  const w = 1600, h = 520;
  return svg(w, h, `
  ${keycap(20, 20, 480, { stroke: 0.045 })}
  <text x="570" y="235" font-family="Archivo Black" font-size="190" fill="${C.cream}" stroke="${C.ink}" stroke-width="0" letter-spacing="-4">W KEY</text>
  <text x="570" y="445" font-family="Archivo Black" font-size="190" fill="${C.purple}" letter-spacing="-4">CLUB</text>`);
}

function onlyForward() {
  const w = 1200, h = 1500;
  const s = 300, gap = 34;
  const rowY = 120 + s + gap;
  const rowX = (w - (3 * s + 2 * gap)) / 2;
  const ghost = (x, l) => keycap(x, rowY, s, { outline: true, dashed: true, ink: C.ghost, letter: l, letterFill: C.ghost, stroke: 0.025 });
  return svg(w, h, `
  ${keycap((w - s) / 2, 120, s, { ink: C.ink, stroke: 0.04, halo: 14, haloFill: C.gold })}
  ${ghost(rowX, 'A')}${ghost(rowX + s + gap, 'S')}${ghost(rowX + 2 * (s + gap), 'D')}
  <text x="${w / 2}" y="${rowY + s + 250}" text-anchor="middle" font-family="Archivo Black" font-size="196" fill="${C.cream}" letter-spacing="-6">ONLY</text>
  <text x="${w / 2}" y="${rowY + s + 450}" text-anchor="middle" font-family="Archivo Black" font-size="196" fill="${C.cream}" letter-spacing="-6">FORWARD.</text>
  <text x="${w / 2}" y="${rowY + s + 560}" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="40" fill="${C.purple}" letter-spacing="6">WKEYCLUB.COM</text>`);
}

function loopTour() {
  const w = 1200, h = 1600;
  const top = 470, rowH = 78;
  const rows = ACHIEVEMENTS.map(([n, t], i) => {
    const y = top + i * rowH;
    const last = i === ACHIEVEMENTS.length - 1;
    const col = last ? C.gold : C.cream;
    return `
    <text x="330" y="${y}" text-anchor="end" font-family="Space Mono" font-weight="700" font-size="34" fill="${last ? C.gold : C.purple}">${n.toLocaleString('en-US')}</text>
    <text x="370" y="${y}" font-family="Anton" font-size="52" fill="${col}" letter-spacing="1.5">${esc(t.toUpperCase())}</text>
    ${last ? `<text x="1160" y="${y}" text-anchor="end" font-family="Space Mono" font-weight="700" font-size="26" fill="${C.gold}">SOLD OUT</text>` : ''}`;
  }).join('');
  return svg(w, h, `
  <text x="${w / 2}" y="220" text-anchor="middle" font-family="Anton" font-size="250" fill="${C.cream}" letter-spacing="4">W KEY CLUB</text>
  <text x="${w / 2}" y="300" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="40" fill="${C.gold}" letter-spacing="10">THE INFINITE LOOP</text>
  <text x="${w / 2}" y="355" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="40" fill="${C.gold}" letter-spacing="10">WORLD TOUR</text>
  <line x1="40" y1="400" x2="${w - 40}" y2="400" stroke="${C.cream}" stroke-width="4"/>
  ${rows}
  <line x1="40" y1="${top + 13 * rowH - 30}" x2="${w - 40}" y2="${top + 13 * rowH - 30}" stroke="${C.cream}" stroke-width="4"/>
  <text x="${w / 2}" y="${top + 13 * rowH + 40}" text-anchor="middle" font-family="Space Mono" font-size="32" fill="${C.cream}" opacity="0.75">you no longer press the key. the key presses you.</text>`);
}

function keyPressesYou() {
  const w = 1200, h = 1500;
  const cx = 600, cy = 640;
  const rays = [];
  const n = 60;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const long = i % 2 === 0;
    const r0 = 270, r1 = long ? 470 : 400;
    const da = (Math.PI * 2 / n) * (long ? 0.2 : 0.14);
    const p = (r, ang) => `${(cx + r * Math.cos(ang)).toFixed(1)},${(cy + r * Math.sin(ang)).toFixed(1)}`;
    rays.push(`<polygon points="${p(r0, a - da)} ${p(r1, a)} ${p(r0, a + da)}" fill="${C.gold}"/>`);
  }
  const rText = 530;
  const phrase = 'THE KEY PRESSES YOU ✦ YOU NO LONGER PRESS THE KEY ✦ '.repeat(2);
  return svg(w, h, `
  <defs><path id="ring" d="M ${cx},${cy - rText} a ${rText},${rText} 0 1,1 -0.01,0"/></defs>
  <circle cx="${cx}" cy="${cy}" r="${rText + 58}" fill="none" stroke="${C.gold}" stroke-width="5"/>
  <circle cx="${cx}" cy="${cy}" r="${rText - 42}" fill="none" stroke="${C.gold}" stroke-width="3"/>
  ${rays.join('')}
  <text font-family="Space Mono" font-weight="700" font-size="40" fill="${C.cream}" letter-spacing="6.6"><textPath href="#ring" xlink:href="#ring">${phrase}</textPath></text>
  ${keycap(cx - 190, cy - 190, 380, { stroke: 0.045 })}
  <text x="${cx}" y="1365" text-anchor="middle" font-family="UnifrakturMaguntia" font-size="120" fill="${C.gold}">Wanderer of the Wastes</text>
  <text x="${cx}" y="1445" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="34" fill="${C.cream}" letter-spacing="8">50,000 W'S · WKEYCLUB.COM</text>`);
}

function collegiate() {
  const w = 1200, h = 900;
  const arc = `M 100,400 Q 600,170 1100,400`;
  return svg(w, h, `
  <defs><path id="arc" d="${arc}"/></defs>
  <text font-family="Graduate" font-size="168" fill="${C.purple}" stroke="${C.ink}" stroke-width="10" paint-order="stroke" text-anchor="middle" letter-spacing="6"><textPath href="#arc" xlink:href="#arc" startOffset="50%">W KEY CLUB</textPath></text>
  <text x="600" y="610" text-anchor="middle" font-family="Graduate" font-size="230" fill="${C.ink}">W</text>
  <text x="250" y="590" text-anchor="middle" font-family="Graduate" font-size="64" fill="${C.ink}">EST.</text>
  <text x="950" y="590" text-anchor="middle" font-family="Graduate" font-size="64" fill="${C.ink}">2025</text>
  <text x="600" y="760" text-anchor="middle" font-family="Graduate" font-size="62" fill="${C.ink}" letter-spacing="8">DEPT. OF REPETITION</text>`);
}

function wall() {
  const w = 1200, h = 1300;
  const cols = 15, rows = 14, cw = 76, rh = 80;
  const x0 = (w - cols * cw) / 2 + cw / 2;
  let t = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hit = r === 9 && c === 10;
      t += `<text x="${x0 + c * cw}" y="${70 + r * rh}" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="${hit ? 78 : 66}" fill="${hit ? C.purple : C.ink}">${hit ? 'W' : 'w'}</text>`;
    }
  }
  return svg(w, h, `${t}
  <text x="${w / 2}" y="${70 + rows * rh + 60}" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="36" fill="${C.ink}" letter-spacing="10">WKEYCLUB.COM</text>`);
}

function wAboutIt() {
  const w = 1200, h = 560;
  return svg(w, h, `
  <text x="40" y="150" font-family="Space Mono" font-weight="700" font-size="76" fill="${C.ink}">why talk about it</text>
  <text x="40" y="270" font-family="Space Mono" font-weight="700" font-size="76" fill="${C.ink}">when you can <tspan fill="${C.purple}">w</tspan> about it</text>
  <rect x="1104" y="206" width="42" height="76" fill="${C.purple}"/>
  <text x="40" y="400" font-family="Space Mono" font-size="34" fill="${C.ink}" opacity="0.6">&gt; achievement unlocked: wpression session [250]</text>`);
}

function star(cx, cy, r, fill) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
}

function higherSelf() {
  const w = 1200, h = 640;
  return svg(w, h, `
  <rect x="30" y="30" width="1140" height="500" rx="56" fill="${C.ink}" stroke="${C.gold}" stroke-width="10"/>
  <circle cx="190" cy="210" r="100" fill="${C.gold}"/>
  ${star(190, 214, 64, C.ink)}
  <text x="340" y="140" font-family="Space Mono" font-weight="700" font-size="34" fill="${C.gold}" letter-spacing="6">ACHIEVEMENT UNLOCKED</text>
  <text x="340" y="250" font-family="Archivo Black" font-size="68" fill="${C.cream}" letter-spacing="-1">Wreflection Eternal</text>
  <text x="340" y="345" font-family="Space Mono" font-size="34" fill="${C.cream}" opacity="0.85">you've met your higher self.</text>
  <text x="340" y="395" font-family="Space Mono" font-size="34" fill="${C.cream}" opacity="0.85">they look like you, but with</text>
  <text x="340" y="445" font-family="Space Mono" font-size="34" fill="${C.cream}" opacity="0.85">carpal tunnel.</text>
  <rect x="80" y="440" width="220" height="56" rx="28" fill="${C.purple}"/>
  <text x="190" y="479" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="30" fill="${C.cream}">100,000 W</text>
  <text x="${w / 2}" y="610" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="30" fill="${C.ink}" letter-spacing="8">WKEYCLUB.COM</text>`);
}

function hatPatch() {
  // Embroidery: 2 thread colors, no fine text, thick strokes.
  const w = 1200, h = 520;
  return svg(w, h, `
  ${keycap(20, 20, 480, { stroke: 0.06, side: C.cream, letterSize: 0.5 })}
  <text x="560" y="300" font-family="Archivo Black" font-size="200" fill="${C.cream}" letter-spacing="-4">WKC</text>`);
}

function sticker() {
  const w = 1000, h = 1000;
  return svg(w, h, keycap(110, 110, 780, { tag: 'wKeyClub', halo: 70, haloFill: '#FFFFFF', stroke: 0.04 }));
}

// garment: the color it is designed to print on (used for previews only)
export const DESIGNS = [
  { id: 'club-key', name: 'Club Key', fn: clubKey, product: 'Left-chest mark (any tee/hoodie), sticker base', garment: '#121016', print: '3.5 in wide on chest' },
  { id: 'lockup', name: 'Wordmark Lockup', fn: lockup, product: 'Hoodie front, banner, store header', garment: '#121016', print: '10 in wide' },
  { id: 'only-forward', name: 'Only Forward', fn: onlyForward, product: 'Black tee, front', garment: '#121016', print: '12 in wide' },
  { id: 'loop-tour', name: 'Infinite Loop Tour', fn: loopTour, product: 'Black tee, back (pair with Club Key on front)', garment: '#121016', print: '12 x 16 in' },
  { id: 'key-presses-you', name: 'The Key Presses You', fn: keyPressesYou, product: 'Black tee or hoodie, front', garment: '#121016', print: '12 in wide' },
  { id: 'collegiate', name: 'Dept. of Repetition', fn: collegiate, product: 'Heather grey crewneck, front', garment: '#B9B8BD', print: '11 in wide' },
  { id: 'wall', name: 'Find the W', fn: wall, product: 'Natural canvas tote', garment: '#E9E1CE', print: '11 in wide' },
  { id: 'w-about-it', name: 'W About It', fn: wAboutIt, product: 'White tee, front', garment: '#F7F7F5', print: '11 in wide' },
  { id: 'higher-self', name: 'Higher Self', fn: higherSelf, product: 'White tee, front', garment: '#F7F7F5', print: '11 in wide' },
  { id: 'hat', name: 'WKC Dad Hat', fn: hatPatch, product: 'Black dad hat, front embroidery (2 thread colors)', garment: '#121016', print: '4 in wide' },
  { id: 'sticker', name: 'Keycap Sticker', fn: sticker, product: '3 in die-cut sticker (white border is the cut line)', garment: '#7B5CE0', print: '3 x 3 in' },
];
