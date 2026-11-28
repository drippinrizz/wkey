/**
 * Composable depth / texture / light effects for the Canvas2D renderer.
 *
 * Everything here uses only the Canvas2D features that behave identically in the browser and in
 * @napi-rs/canvas (Skia): path fills with 'evenodd', clipping, `shadow*`, linear/radial gradients,
 * `globalCompositeOperation`, and a seeded noise tile repeated with `createPattern`. No `ctx.filter`
 * blur (unreliable across backends) and no per-pixel image data, so the editor preview, hosted OBS
 * sources and server exports stay pixel-identical. Grain is seeded, so preview == export.
 *
 * A `Trace` draws a silhouette sub-path WITHOUT calling beginPath/fill, so the same geometry can be
 * reused for the fill, the clip and the donut paths the inner effects need.
 */
import type { Bevel, Glow, Shadow, Texture, Vignette } from '@wkey/templates';
import type { Ctx2D, CanvasLike, RenderOptions } from './types';

/** Appends a closed silhouette sub-path to the current path (no beginPath, no fill/stroke). */
export type Trace = (ctx: Ctx2D) => void;

/* ------------------------------------------------------------------ shared helpers */

/** Deterministic xorshift PRNG in [0,1). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** Offscreen canvas factory for the browser (node passes its own via RenderOptions.createCanvas). */
export function defaultCreateCanvas(w: number, h: number): CanvasLike {
  const g = globalThis as { OffscreenCanvas?: new (w: number, h: number) => unknown; document?: { createElement(t: string): { width: number; height: number } } };
  if (g.OffscreenCanvas) return new g.OffscreenCanvas(w, h);
  if (g.document) {
    const c = g.document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

/** color + alpha → 'rgba(r,g,b,a)'. Handles #rgb/#rgba/#rrggbb/#rrggbbaa, rgb()/rgba(), 'transparent'. */
function rgba(color: unknown, a: number): string {
  const c = typeof color === 'string' ? color.trim() : '#000000';
  const clamp = Math.max(0, Math.min(1, a));
  if (c === 'transparent') return 'rgba(0,0,0,0)';
  if (c[0] === '#') {
    let r = 0;
    let g = 0;
    let b = 0;
    let base = 1;
    if (c.length === 4 || c.length === 5) {
      r = parseInt(c[1] + c[1], 16);
      g = parseInt(c[2] + c[2], 16);
      b = parseInt(c[3] + c[3], 16);
      if (c.length === 5) base = parseInt(c[4] + c[4], 16) / 255;
    } else if (c.length === 7 || c.length === 9) {
      r = parseInt(c.slice(1, 3), 16);
      g = parseInt(c.slice(3, 5), 16);
      b = parseInt(c.slice(5, 7), 16);
      if (c.length === 9) base = parseInt(c.slice(7, 9), 16) / 255;
    }
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return `rgba(0,0,0,${clamp})`;
    return `rgba(${r},${g},${b},${clamp * base})`;
  }
  const m = /^rgba?\(([^)]+)\)/.exec(c);
  if (m) {
    const parts = m[1].split(',').map((p) => parseFloat(p));
    const [r, g, b] = parts;
    const base = parts.length > 3 ? parts[3] : 1;
    return `rgba(${r || 0},${g || 0},${b || 0},${clamp * base})`;
  }
  return `rgba(0,0,0,${clamp})`;
}

/**
 * Hard cost bounds. Blur is the operation whose cost varies most between Skia builds, so effect
 * blurs are capped in device pixels; full-surface passes (grain, vignette) are skipped beyond a
 * pixel budget so no single effect can scale without limit. Both caps sit above anything the
 * catalog renders at its export limits, so normal output is unchanged.
 */
export const MAX_EFFECT_BLUR_PX = 160;
export const EFFECT_PIXEL_BUDGET = 3840 * 2160 * 2;

/** device-pixel area of a w×h box at `scale` exceeds the budget → skip the full-surface pass */
function overBudget(w: number, h: number, scale: number | undefined): boolean {
  const s = scale ?? 1;
  return !(w * h * s * s <= EFFECT_PIXEL_BUDGET);
}

function setShadow(ctx: Ctx2D, color: string, blur: number, x: number, y: number, scale: number) {
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.min(Math.max(0, blur * scale), MAX_EFFECT_BLUR_PX);
  ctx.shadowOffsetX = x * scale;
  ctx.shadowOffsetY = y * scale;
}
function clearShadow(ctx: Ctx2D) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/* ------------------------------------------------------------------ outer glow (drawn BEFORE the fill) */

/**
 * A soft coloured halo behind the silhouette. Fills the shape in the glow colour with a blurred
 * shadow so the bloom spills outward; the real fill is painted over it afterwards, leaving only the
 * halo. For `inset` glows this is a no-op (handled by drawInnerEffects).
 */
export function drawOuterGlow(ctx: Ctx2D, trace: Trace, glow: Glow, scale: number) {
  if (glow.inset || !glow.blur) return;
  const color = typeof glow.color === 'string' ? glow.color : '#FFFFFF';
  ctx.save();
  ctx.globalAlpha *= glow.opacity ?? 1;
  ctx.fillStyle = color;
  const passes = 1 + Math.round(glow.spread ?? 0);
  for (let i = 0; i < passes; i++) {
    setShadow(ctx, color, glow.blur, 0, 0, scale);
    ctx.beginPath();
    trace(ctx);
    ctx.fill();
  }
  clearShadow(ctx);
  ctx.restore();
}

/* ------------------------------------------------------------------ inner effects (drawn AFTER the fill, clipped) */

/** Inner shadow / inner glow / bevel, all clipped to the silhouette so they sit on the surface. */
export function drawInnerEffects(
  ctx: Ctx2D,
  trace: Trace,
  w: number,
  h: number,
  e: { innerShadow?: Shadow; glow?: Glow; bevel?: Bevel },
  scale: number,
) {
  const hasInnerGlow = e.glow && e.glow.inset && e.glow.blur > 0;
  if (!e.innerShadow && !hasInnerGlow && !e.bevel) return;

  ctx.save();
  ctx.beginPath();
  trace(ctx);
  ctx.clip();

  // inner glow first (sits under an inner shadow if both are present)
  if (hasInnerGlow && e.glow) {
    innerCast(ctx, trace, w, h, typeof e.glow.color === 'string' ? e.glow.color : '#FFFFFF', e.glow.blur, 0, 0, scale, (e.glow.opacity ?? 1), 1 + Math.round(e.glow.spread ?? 0));
  }
  if (e.innerShadow) {
    const s = e.innerShadow;
    innerCast(ctx, trace, w, h, typeof s.color === 'string' ? s.color : '#000000', s.blur ?? 0, s.x ?? 0, s.y ?? 0, scale, 1, 1);
  }
  if (e.bevel) drawBevel(ctx, trace, w, h, e.bevel, scale);

  ctx.restore();
}

/**
 * Casts a blurred edge inward: fills a donut (box ⊖ silhouette, even-odd) in `color` with a shadow,
 * while clipped to the silhouette, so only the shadow spilling in from the silhouette edge shows.
 */
function innerCast(ctx: Ctx2D, trace: Trace, w: number, h: number, color: string, blur: number, x: number, y: number, scale: number, opacity: number, passes: number) {
  const m = blur + Math.max(Math.abs(x), Math.abs(y)) + 16;
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.fillStyle = color;
  for (let i = 0; i < Math.max(1, passes); i++) {
    setShadow(ctx, color, blur, x, y, scale);
    ctx.beginPath();
    ctx.rect(-m, -m, w + m * 2, h + m * 2);
    trace(ctx);
    ctx.fill('evenodd');
  }
  clearShadow(ctx);
  ctx.restore();
}

/**
 * Edge light + shade. A diagonal light→shade gradient over the surface (soft-light), plus two thin
 * inner edge strokes — a light one on the lit side and a dark one opposite — for a crisp bevel.
 * Caller has already clipped to the silhouette.
 */
function drawBevel(ctx: Ctx2D, trace: Trace, w: number, h: number, bevel: Bevel, scale: number) {
  const intensity = Math.max(0, Math.min(1, bevel.intensity ?? 0.4));
  if (intensity <= 0) return;
  const light = typeof bevel.light === 'string' ? bevel.light : '#FFFFFF';
  const shade = typeof bevel.shadow === 'string' ? bevel.shadow : '#000000';
  const rad = ((bevel.angle ?? 135) * Math.PI) / 180;
  // light comes from `angle`; unit vector points from the lit corner toward the far corner
  const ux = Math.cos(rad);
  const uy = -Math.sin(rad);
  const cx = w / 2;
  const cy = h / 2;
  const half = (Math.abs(w * ux) + Math.abs(h * uy)) / 2;
  const lit = bevel.inset ? shade : light;
  const dark = bevel.inset ? light : shade;

  // 1) soft diagonal gradient across the surface
  ctx.save();
  const g = ctx.createLinearGradient(cx - ux * half, cy - uy * half, cx + ux * half, cy + uy * half);
  g.addColorStop(0, rgba(lit, intensity * 0.9));
  g.addColorStop(0.45, rgba(lit, 0));
  g.addColorStop(0.55, rgba(dark, 0));
  g.addColorStop(1, rgba(dark, intensity * 0.9));
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // 2) crisp inner edge strokes (clipped: only the inner half of each stroke shows)
  const size = (bevel.size && bevel.size > 0 ? bevel.size : Math.max(1.5, Math.min(w, h) * 0.04));
  const off = Math.max(0.5, size * 0.6);
  ctx.save();
  ctx.lineWidth = size;
  ctx.lineJoin = 'round';
  // lit edge: stroke shifted toward the light source
  ctx.save();
  ctx.globalAlpha *= intensity;
  ctx.translate(-ux * off, -uy * off);
  ctx.strokeStyle = lit;
  ctx.beginPath();
  trace(ctx);
  ctx.stroke();
  ctx.restore();
  // shaded edge: stroke shifted away from the light
  ctx.save();
  ctx.globalAlpha *= intensity;
  ctx.translate(ux * off, uy * off);
  ctx.strokeStyle = dark;
  ctx.beginPath();
  trace(ctx);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  void scale;
}

/* ------------------------------------------------------------------ grain / film noise */

interface TileCacheEntry {
  key: string;
  canvas: CanvasLike;
}
const tileCache: TileCacheEntry[] = [];
const TILE = 112;

function grainTile(make: (w: number, h: number) => CanvasLike, tex: Texture): CanvasLike {
  const color = typeof tex.color === 'string' ? tex.color : '#000000';
  const type = tex.type ?? 'grain';
  const intensity = Math.max(0, Math.min(1, tex.intensity ?? 0.5));
  const dot = Math.max(1, Math.round((tex.scale ?? 1) * (type === 'speckle' ? 2 : 1)));
  const seed = tex.seed ?? 1;
  const key = `${type}|${color}|${intensity.toFixed(3)}|${dot}|${seed}`;
  const hit = tileCache.find((e) => e.key === key);
  if (hit) return hit.canvas;

  const c = make(TILE, TILE);
  if (!c) return null;
  const g = c.getContext('2d');
  const rand = seeded(seed * 2654435761);
  if (type === 'grain') {
    // balanced film grain: neutral so flat colour is preserved, specks lighten AND darken (use with 'overlay'/'soft-light')
    const coverage = 0.1 + 0.28 * intensity;
    const count = Math.round((TILE * TILE * coverage) / (dot * dot));
    for (let i = 0; i < count; i++) {
      const a = 0.25 + 0.75 * rand();
      g.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(0,0,0,${a.toFixed(3)})`;
      g.fillRect(Math.floor(rand() * TILE), Math.floor(rand() * TILE), dot, dot);
    }
  } else {
    // coloured specks on transparent (noise / speckle) — tint with the given colour and blend
    const coverage = (type === 'speckle' ? 0.06 : 0.16) * (0.4 + 0.6 * intensity);
    const count = Math.round((TILE * TILE * coverage) / (dot * dot));
    g.fillStyle = color;
    for (let i = 0; i < count; i++) {
      g.globalAlpha = (0.2 + 0.8 * rand()) * intensity;
      g.fillRect(Math.floor(rand() * TILE), Math.floor(rand() * TILE), dot, dot);
    }
  }
  tileCache.push({ key, canvas: c });
  if (tileCache.length > 24) tileCache.shift();
  return c;
}

function grainPattern(ctx: Ctx2D, tex: Texture, opts: RenderOptions) {
  const make = opts.createCanvas ?? defaultCreateCanvas;
  const tile = grainTile(make, tex);
  if (!tile) return null;
  return ctx.createPattern(tile, 'repeat');
}

/** Grain clipped to a silhouette (layer-level texture). */
export function drawSurfaceTexture(ctx: Ctx2D, trace: Trace, w: number, h: number, tex: Texture, opts: RenderOptions) {
  if (overBudget(w, h, opts.scale)) return;
  const pat = grainPattern(ctx, tex, opts);
  if (!pat) return;
  ctx.save();
  ctx.beginPath();
  trace(ctx);
  ctx.clip();
  try {
    ctx.globalCompositeOperation = tex.blend ?? 'overlay';
  } catch {
    /* unsupported blend */
  }
  ctx.globalAlpha *= tex.opacity ?? 1;
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Full-artboard grain overlay (drawn last, under the watermark). Local coords 0,0 = artboard origin. */
export function drawArtboardTexture(ctx: Ctx2D, w: number, h: number, tex: Texture, opts: RenderOptions) {
  if (overBudget(w, h, opts.scale)) return;
  const pat = grainPattern(ctx, tex, opts);
  if (!pat) return;
  ctx.save();
  try {
    ctx.globalCompositeOperation = tex.blend ?? 'overlay';
  } catch {
    /* unsupported blend */
  }
  ctx.globalAlpha = tex.opacity ?? 1;
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/* ------------------------------------------------------------------ vignette */

/** Radial edge darkening over the whole artboard. */
export function drawVignette(ctx: Ctx2D, w: number, h: number, vig: Vignette, scale?: number) {
  const intensity = Math.max(0, Math.min(1, vig.intensity ?? 0.4));
  if (intensity <= 0 || overBudget(w, h, scale)) return;
  const color = typeof vig.color === 'string' ? vig.color : '#000000';
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.hypot(w, h) / 2;
  const inner = r * Math.max(0, Math.min(0.98, vig.size ?? 0.5));
  const g = ctx.createRadialGradient(cx, cy, inner, cx, cy, r);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(1, rgba(color, intensity));
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
