/**
 * Reusable decoration geometry shared by several style kits.
 * Everything returns plain layer JSON (locked vector/shape/pattern layers).
 */
import { rect, pattern, vec, type Box, type Common, type Dyn, type Obj } from './kit';

const r = (n: number) => Math.round(n * 100) / 100;

/** Rectangles as path data. */
function rects(list: [number, number, number, number][]): string {
  return list.map(([x, y, w, h]) => `M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}Z`).join('');
}

/** Four L-shaped corner brackets inside a w×h box. */
export function bracketsPath(w: number, h: number, len: number, t: number): string {
  return rects([
    [0, 0, len, t],
    [0, 0, t, len],
    [w - len, 0, len, t],
    [w - t, 0, t, len],
    [0, h - t, len, t],
    [0, h - len, t, len],
    [w - len, h - t, len, t],
    [w - t, h - len, t, len],
  ]);
}

export function brackets(b: Box, fill: Dyn<string>, len = 40, t = 4, o: Common = {}): Obj {
  return vec(b, bracketsPath(b[2], b[3], len, t), [0, 0, b[2], b[3]], { fill, ...o });
}

/** Ruler ticks along the long side of a box. `every` = major tick interval. */
export function ticks(b: Box, fill: Dyn<string>, count: number, o: Common & { every?: number; thickness?: number; vertical?: boolean } = {}): Obj {
  const [, , w, h] = b;
  const t = o.thickness ?? 2;
  const every = o.every ?? 5;
  const list: [number, number, number, number][] = [];
  for (let i = 0; i <= count; i++) {
    const major = i % every === 0;
    if (o.vertical) {
      const y = (i / count) * (h - t);
      const len = major ? w : w * 0.5;
      list.push([0, y, len, t]);
    } else {
      const x = (i / count) * (w - t);
      const len = major ? h : h * 0.5;
      list.push([x, h - len, t, len]);
    }
  }
  const { every: _e, thickness: _t, vertical: _v, ...rest } = o;
  return vec(b, rects(list), [0, 0, w, h], { fill, ...rest });
}

/** Hazard tape: solid band + diagonal stripes. */
export function hazard(b: Box, base: Dyn<string>, stripe: Dyn<string>, spacing = 28, o: Common = {}): Obj[] {
  return [rect(b, { fill: base, ...o }), pattern(b, 'diagonal', { color: stripe, spacing, size: spacing * 0.36, ...o })];
}

/** Row of chevrons ››› */
export function chevronsPath(n: number, w: number, h: number, gap: number): string {
  const cw = (w - gap * (n - 1)) / n;
  const th = cw * 0.45;
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = i * (cw + gap);
    d += `M${r(x)} 0L${r(x + th)} 0L${r(x + cw)} ${r(h / 2)}L${r(x + th)} ${r(h)}L${r(x)} ${r(h)}L${r(x + cw - th)} ${r(h / 2)}Z`;
  }
  return d;
}
export function chevrons(b: Box, fill: Dyn<string>, n = 3, o: Common = {}): Obj {
  return vec(b, chevronsPath(n, b[2], b[3], b[2] * 0.04), [0, 0, b[2], b[3]], { fill, ...o });
}

/** Circle ring as path (outer radius R, thickness t) centred in a 2R box. */
function ringPath(cx: number, cy: number, R: number, t: number): string {
  const i = R - t;
  return `M${r(cx - R)} ${r(cy)}a${R} ${R} 0 1 0 ${r(2 * R)} 0a${R} ${R} 0 1 0 ${r(-2 * R)} 0Z M${r(cx - i)} ${r(cy)}a${i} ${i} 0 1 1 ${r(2 * i)} 0a${i} ${i} 0 1 1 ${r(-2 * i)} 0Z`;
}

/** Radar / reticle: rings + cross hairs + tick ring, drawn as one vector (viewBox 0 0 1000 1000). */
export function reticlePath(): string {
  let d = ringPath(500, 500, 498, 3) + ringPath(500, 500, 360, 2) + ringPath(500, 500, 200, 2) + ringPath(500, 500, 24, 6);
  // cross hairs with a gap in the middle
  d += rects([
    [497, 40, 6, 380],
    [497, 580, 6, 380],
    [40, 497, 380, 6],
    [580, 497, 380, 6],
  ]);
  // tick ring
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r1 = 470;
    const r2 = major ? 430 : 452;
    const w = major ? 4 : 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = -sa * (w / 2);
    const ny = ca * (w / 2);
    d += `M${r(500 + ca * r1 + nx)} ${r(500 + sa * r1 + ny)}L${r(500 + ca * r2 + nx)} ${r(500 + sa * r2 + ny)}L${r(500 + ca * r2 - nx)} ${r(500 + sa * r2 - ny)}L${r(500 + ca * r1 - nx)} ${r(500 + sa * r1 - ny)}Z`;
  }
  return d;
}
export function reticle(b: Box, fill: Dyn<string>, o: Common = {}): Obj {
  return vec(b, reticlePath(), [0, 0, 1000, 1000], { fill, fillRule: 'evenodd', ...o });
}

/**
 * Radar beam: a sector (pie wedge) spanning `spanDeg`, pointing up, in a square 1000×1000 box.
 * Spin it (`anim('spin', { loop:true, easing:'linear' })`) for a rotating radar sweep. `fill` may be
 * a gradient to fade the trailing edge.
 */
export function wedge(b: Box, fill: Dyn<string> | Obj, spanDeg = 42, o: Common = {}): Obj {
  const R = 498;
  const cx = 500;
  const cy = 500;
  const a0 = ((-spanDeg / 2) * Math.PI) / 180 - Math.PI / 2;
  const a1 = ((spanDeg / 2) * Math.PI) / 180 - Math.PI / 2;
  const x0 = cx + R * Math.cos(a0);
  const y0 = cy + R * Math.sin(a0);
  const x1 = cx + R * Math.cos(a1);
  const y1 = cy + R * Math.sin(a1);
  const large = spanDeg > 180 ? 1 : 0;
  const d = `M${cx} ${cy}L${r(x0)} ${r(y0)}A${R} ${R} 0 ${large} 1 ${r(x1)} ${r(y1)}Z`;
  return vec(b, d, [0, 0, 1000, 1000], { fill: fill as Dyn<string>, ...o });
}

/** A ring (annulus) vector in a square box. */
export function ring(b: Box, fill: Dyn<string>, thickness: number, o: Common = {}): Obj {
  const R = b[2] / 2;
  return vec(b, ringPath(R, R, R, thickness), [0, 0, b[2], b[2]], { fill, fillRule: 'evenodd', ...o });
}

/** Normalized polygon points for a rectangle with cut corners. c = chamfer as a fraction of height. */
export function chamferPts(w: number, h: number, c: number, corners: ('tl' | 'tr' | 'br' | 'bl')[] = ['tl', 'br']): [number, number][] {
  const cx = c / w;
  const cy = c / h;
  const has = (k: 'tl' | 'tr' | 'br' | 'bl') => corners.includes(k);
  const pts: [number, number][] = [];
  if (has('tl')) pts.push([0, cy], [cx, 0]);
  else pts.push([0, 0]);
  if (has('tr')) pts.push([1 - cx, 0], [1, cy]);
  else pts.push([1, 0]);
  if (has('br')) pts.push([1, 1 - cy], [1 - cx, 1]);
  else pts.push([1, 1]);
  if (has('bl')) pts.push([cx, 1], [0, 1 - cy]);
  else pts.push([0, 1]);
  return pts;
}

/** Parallelogram points (slanted plate). slant = horizontal offset px. */
export function slantPts(w: number, slant: number): [number, number][] {
  const s = slant / w;
  return [
    [s, 0],
    [1, 0],
    [1 - s, 1],
    [0, 1],
  ];
}

/** Barcode-ish stripe block (decorative). Deterministic from seed. */
export function barcodePath(w: number, h: number, seed = 7): string {
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const list: [number, number, number, number][] = [];
  let x = 0;
  while (x < w) {
    const bw = 1 + Math.floor(rnd() * 4) * (w / 120);
    if (rnd() > 0.35) list.push([x, 0, Math.min(bw, w - x), h]);
    x += bw + w / 120;
  }
  return rects(list);
}
export function barcode(b: Box, fill: Dyn<string>, seed = 7, o: Common = {}): Obj {
  return vec(b, barcodePath(b[2], b[3], seed), [0, 0, b[2], b[3]], { fill, ...o });
}

/** Dotted/segmented progress-like bar: n segments. */
export function segmentsPath(w: number, h: number, n: number, gap: number): string {
  const sw = (w - gap * (n - 1)) / n;
  return rects(Array.from({ length: n }, (_, i) => [i * (sw + gap), 0, sw, h] as [number, number, number, number]));
}
export function segments(b: Box, fill: Dyn<string>, n: number, gap = 6, o: Common = {}): Obj {
  return vec(b, segmentsPath(b[2], b[3], n, gap), [0, 0, b[2], b[3]], { fill, ...o });
}

/** Pixel-art style border (stair-stepped corners) as an outline path of thickness t. */
export function pixelFramePath(w: number, h: number, p: number): string {
  // outer frame minus inner frame, corners notched by one pixel step
  const outer = `M${p} 0H${w - p}V${p}H${w}V${h - p}H${w - p}V${h}H${p}V${h - p}H0V${p}H${p}Z`;
  const t = p;
  const inner = `M${p + t} ${t}H${w - p - t}V${p + t}H${w - t}V${h - p - t}H${w - p - t}V${h - t}H${p + t}V${h - p - t}H${t}V${p + t}H${p + t}Z`;
  return outer + inner;
}
export function pixelFrame(b: Box, fill: Dyn<string>, p = 8, o: Common = {}): Obj {
  return vec(b, pixelFramePath(b[2], b[3], p), [0, 0, b[2], b[3]], { fill, fillRule: 'evenodd', ...o });
}

/** Rectangular outline (frame) of thickness t as an evenodd path. */
export function frame(b: Box, fill: Dyn<string>, t: number, o: Common & { radius?: number } = {}): Obj {
  const [, , w, h] = b;
  const { radius: _r, ...rest } = o;
  return vec(b, `M0 0H${w}V${h}H0Z M${t} ${t}V${h - t}H${w - t}V${t}Z`, [0, 0, w, h], { fill, fillRule: 'evenodd', ...rest });
}

/** Sparkle / four-point star. */
export const SPARKLE = 'M50 0C53 30 70 47 100 50C70 53 53 70 50 100C47 70 30 53 0 50C30 47 47 30 50 0Z';
export function sparkle(b: Box, fill: Dyn<string>, o: Common = {}): Obj {
  return vec(b, SPARKLE, [0, 0, 100, 100], { fill, ...o });
}

/** Pixel sprite from rows of '.' / 'X'. Returns { path, viewBox } in unit squares. */
export function sprite(rows: string[]): { path: string; viewBox: [number, number, number, number] } {
  const list: [number, number, number, number][] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] === 'X') {
        let run = 1;
        while (row[x + run] === 'X') run++;
        list.push([x, y, run, 1]);
        x += run;
      } else x++;
    }
  });
  return { path: rects(list), viewBox: [0, 0, Math.max(...rows.map((row) => row.length)), rows.length] };
}

export const SPRITES = {
  heart: ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
  coin: ['..XXXX..', '.XXXXXX.', 'XXX..XXX', 'XXX.XXXX', 'XXX.XXXX', 'XXX..XXX', '.XXXXXX.', '..XXXX..'],
  star: ['....X....', '....X....', '...XXX...', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '..XX.XX..', '.XX...XX.'],
  arrow: ['X....', 'XX...', 'XXX..', 'XXXX.', 'XXX..', 'XX...', 'X....'],
  pad: ['..XXXXXXXXXX..', '.XXXXXXXXXXXX.', 'XX.XXXXXXXX.XX', 'X...XXXXXX.X.X', 'XX.XXXXXXXX.XX', 'XXXXXXXXXXXXXX', 'XXXX......XXXX', '.XX........XX.'],
  sparkle: ['...X...', '...X...', '.......', 'XX.X.XX', '.......', '...X...', '...X...'],
};

export function pixelSprite(b: Box, rows: string[], fill: Dyn<string>, o: Common = {}): Obj {
  const s = sprite(rows);
  return vec(b, s.path, s.viewBox, { fill, ...o });
}

/** Plus / cross mark. */
export function plus(b: Box, fill: Dyn<string>, t = 0.18, o: Common = {}): Obj {
  const a = (1 - t) / 2;
  return vec(b, rects([[a * 100, 0, t * 100, 100], [0, a * 100, 100, t * 100]]), [0, 0, 100, 100], { fill, ...o });
}
