import type { EffectLayer, ImageLayer, Layer, PatternLayer, ResolvedArtboard, ShapeLayer, TextLayer, Texture, VectorLayer, Vignette, WidgetLayer } from '@wkey/templates';
import { animationState, type AnimState } from './animation';
import { drawEffectFallback } from './effect-layers';
import { cssFont, layoutText, measure, applyCase } from './text';
import { widgetText } from './widgets';
import {
  defaultCreateCanvas,
  drawArtboardTexture,
  drawInnerEffects,
  drawOuterGlow,
  drawSurfaceTexture,
  drawVignette,
  seeded,
  type Trace,
} from './effects';
import type { Ctx2D, RenderOptions } from './types';

type Box = { x: number; y: number; width: number; height: number };

const BLEND: Record<string, string> = { normal: 'source-over' };

/* ------------------------------------------------------------------ fills */

function isColorString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

export function makeFill(ctx: Ctx2D, fill: unknown, box: Box): string | CanvasGradient | null {
  if (fill === undefined || fill === null || fill === '') return null;
  if (isColorString(fill)) return fill;
  const f = fill as { type?: string; angle?: number; cx?: number; cy?: number; r?: number; stops?: { offset: number; color: unknown }[] };
  if (!f.stops?.length) return null;
  let g: CanvasGradient;
  if (f.type === 'radial') {
    const cx = box.x + (f.cx ?? 0.5) * box.width;
    const cy = box.y + (f.cy ?? 0.5) * box.height;
    g = ctx.createRadialGradient(cx, cy, 0, cx, cy, (f.r ?? 0.75) * Math.max(box.width, box.height));
  } else {
    const a = ((f.angle ?? 90) * Math.PI) / 180;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const half = (Math.abs(box.width * Math.cos(a)) + Math.abs(box.height * Math.sin(a))) / 2;
    g = ctx.createLinearGradient(cx - Math.cos(a) * half, cy - Math.sin(a) * half, cx + Math.cos(a) * half, cy + Math.sin(a) * half);
  }
  for (const s of f.stops) {
    if (isColorString(s.color)) {
      try {
        g.addColorStop(Math.max(0, Math.min(1, s.offset)), s.color);
      } catch {
        /* invalid color from user input — skip stop */
      }
    }
  }
  return g;
}

/* ------------------------------------------------------------------ paths */

/** Appends a rounded-rect sub-path (no beginPath — composable into donut / clip paths). */
function roundRectSub(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}
function roundRectPath(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  roundRectSub(ctx, x, y, w, h, r);
}

/** Appends a chamfered-rect (cut top-left / bottom-right) sub-path (no beginPath). */
function chamferSub(ctx: Ctx2D, x: number, y: number, w: number, h: number, c: number) {
  const cc = Math.max(0, Math.min(c, w / 2, h / 2));
  ctx.moveTo(x + cc, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - cc);
  ctx.lineTo(x + w - cc, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + cc);
  ctx.closePath();
}
function chamferPath(ctx: Ctx2D, x: number, y: number, w: number, h: number, c: number) {
  ctx.beginPath();
  chamferSub(ctx, x, y, w, h, c);
}

/** Appends an image-mask silhouette sub-path (no beginPath — composable). */
function traceMask(ctx: Ctx2D, mask: ImageLayer['mask'], w: number, h: number, radius: number) {
  switch (mask) {
    case 'circle':
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.closePath();
      return;
    case 'rounded':
      roundRectSub(ctx, 0, 0, w, h, radius || Math.min(w, h) * 0.08);
      return;
    case 'hexagon': {
      const inset = w * 0.25;
      ctx.moveTo(inset, 0);
      ctx.lineTo(w - inset, 0);
      ctx.lineTo(w, h / 2);
      ctx.lineTo(w - inset, h);
      ctx.lineTo(inset, h);
      ctx.lineTo(0, h / 2);
      ctx.closePath();
      return;
    }
    case 'slant': {
      const s = Math.min(w * 0.12, h * 0.5);
      ctx.moveTo(s, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w - s, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      return;
    }
    default:
      if (radius > 0) roundRectSub(ctx, 0, 0, w, h, radius);
      else ctx.rect(0, 0, w, h);
  }
}
function maskPath(ctx: Ctx2D, mask: ImageLayer['mask'], w: number, h: number, radius: number) {
  ctx.beginPath();
  traceMask(ctx, mask, w, h, radius);
}

/** Appends a shape-layer silhouette sub-path (no beginPath). Returns false for open shapes (line). */
function traceShape(ctx: Ctx2D, layer: ShapeLayer, w: number, h: number): boolean {
  switch (layer.shape) {
    case 'ellipse':
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      return true;
    case 'polygon': {
      const pts = layer.points ?? [];
      if (!pts.length) return false;
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px * w, py * h) : ctx.lineTo(px * w, py * h)));
      ctx.closePath();
      return true;
    }
    case 'line':
      return false;
    default:
      if (layer.chamfer) chamferSub(ctx, 0, 0, w, h, layer.chamfer);
      else if (layer.radius) roundRectSub(ctx, 0, 0, w, h, layer.radius);
      else ctx.rect(0, 0, w, h);
      return true;
  }
}

function applyStroke(ctx: Ctx2D, stroke: { color: unknown; width: number; dash?: number[] } | undefined, box: Box) {
  if (!stroke || !stroke.width) return;
  const s = makeFill(ctx, stroke.color, box);
  if (!s) return;
  ctx.strokeStyle = s;
  ctx.lineWidth = stroke.width;
  ctx.lineJoin = 'round';
  if (stroke.dash?.length) ctx.setLineDash(stroke.dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function setShadow(ctx: Ctx2D, shadow: Layer['shadow'], scale: number) {
  if (!shadow || !isColorString(shadow.color)) return;
  ctx.shadowColor = shadow.color;
  // canvas shadow values are in device pixels, not transformed by ctx scale
  ctx.shadowBlur = (shadow.blur ?? 0) * scale;
  ctx.shadowOffsetX = (shadow.x ?? 0) * scale;
  ctx.shadowOffsetY = (shadow.y ?? 0) * scale;
}

function clearShadow(ctx: Ctx2D) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/* ------------------------------------------------------------------ layer drawers (local coords: 0,0 = box top-left) */

function drawText(ctx: Ctx2D, layer: TextLayer, scale: number, anim: AnimState) {
  if (!layer.text) return;
  const layout = layoutText(ctx, layer);
  ctx.font = layout.font;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(layer.letterSpacing ?? 0) * layout.fontSize}px`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const box: Box = { x: 0, y: 0, width: layer.width, height: layer.height };

  let top = 0;
  if (layer.verticalAlign === 'middle') top = (layer.height - layout.blockHeight) / 2;
  else if (layer.verticalAlign === 'bottom') top = layer.height - layout.blockHeight;

  if (layer.skewX) {
    ctx.translate(layer.width / 2, layer.height / 2);
    ctx.transform(1, 0, Math.tan((-layer.skewX * Math.PI) / 180), 1, 0, 0);
    ctx.translate(-layer.width / 2, -layer.height / 2);
  }

  // approximate ascent so lines sit visually centred in their line box
  const ascent = layout.fontSize * 0.8;
  const halfLeading = (layout.lineHeightPx - layout.fontSize) / 2;

  const lineX = (i: number) => {
    const w = layout.widths[i];
    if (layer.align === 'center') return (layer.width - w) / 2;
    if (layer.align === 'right') return layer.width - w;
    return 0;
  };

  if (layer.background) {
    const bg = makeFill(ctx, layer.background.fill, box);
    if (bg) {
      const px = layer.background.paddingX ?? 0;
      const py = layer.background.paddingY ?? 0;
      const maxW = Math.max(...layout.widths);
      let bx = 0;
      if (layer.align === 'center') bx = (layer.width - maxW) / 2;
      else if (layer.align === 'right') bx = layer.width - maxW;
      ctx.save();
      setShadow(ctx, layer.shadow, scale);
      ctx.fillStyle = bg;
      roundRectPath(ctx, bx - px, top - py, maxW + px * 2, layout.blockHeight + py * 2, layer.background.radius ?? 0);
      ctx.fill();
      ctx.restore();
    }
  }

  const fill = makeFill(ctx, layer.fill, { x: 0, y: top, width: layer.width, height: layout.blockHeight });
  const strokeFill = layer.stroke?.width ? makeFill(ctx, layer.stroke.color, box) : null;

  const drawLines = (offsetX: number, alphaMul = 1) => {
    ctx.globalAlpha *= alphaMul;
    layout.lines.forEach((line, i) => {
      const y = top + i * layout.lineHeightPx + halfLeading + ascent;
      const x = lineX(i) + offsetX;
      if (strokeFill && layer.stroke) {
        ctx.save();
        if (!layer.background) setShadow(ctx, layer.shadow, scale);
        ctx.strokeStyle = strokeFill;
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.lineWidth = layer.stroke.position === 'center' ? layer.stroke.width : layer.stroke.width * 2;
        ctx.strokeText(line, x, y);
        ctx.restore();
      }
      if (fill) {
        ctx.save();
        if (!layer.background && !strokeFill) setShadow(ctx, layer.shadow, scale);
        ctx.fillStyle = fill;
        ctx.fillText(line, x, y);
        ctx.restore();
      }
    });
  };

  if (anim.glitch) {
    // RGB split glitch: offset cyan / magenta ghosts, then the real text
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const saved = fill;
    ctx.fillStyle = '#00F0FF';
    layout.lines.forEach((line, i) => ctx.fillText(line, lineX(i) - anim.glitch * 0.3, top + i * layout.lineHeightPx + halfLeading + ascent));
    ctx.fillStyle = '#FF2E88';
    layout.lines.forEach((line, i) => ctx.fillText(line, lineX(i) + anim.glitch * 0.3, top + i * layout.lineHeightPx + halfLeading + ascent));
    ctx.restore();
    void saved;
  }
  drawLines(0);
}

function drawImage(ctx: Ctx2D, layer: ImageLayer, opts: RenderOptions) {
  const src = typeof layer.src === 'string' ? layer.src : '';
  const img = src ? opts.images?.get(src) : undefined;
  const w = layer.width;
  const h = layer.height;
  const box: Box = { x: 0, y: 0, width: w, height: h };
  const scale = opts.scale ?? 1;

  if (!img) {
    if (!opts.showPlaceholders) return;
    ctx.save();
    maskPath(ctx, layer.mask, w, h, layer.radius);
    ctx.fillStyle = 'rgba(198,255,61,0.07)';
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(198,255,61,0.35)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, h);
      ctx.lineTo(i + h, 0);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    maskPath(ctx, layer.mask, w, h, layer.radius);
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(198,255,61,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    const label = (layer.placeholder ?? 'Drop image').toUpperCase();
    const size = Math.max(12, Math.min(28, w / 12));
    ctx.font = cssFont('JetBrains Mono', 700, size);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.fillStyle = '#C6FF3D';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2);
    ctx.restore();
    return;
  }

  const iw = img.width || img.naturalWidth || 1;
  const ih = img.height || img.naturalHeight || 1;
  let dw: number;
  let dh: number;
  if (layer.fit === 'fill') {
    dw = w;
    dh = h;
  } else {
    const r = layer.fit === 'contain' ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
    dw = iw * r;
    dh = ih * r;
  }
  const zoom = layer.zoom ?? 1;
  dw *= zoom;
  dh *= zoom;
  const fx = layer.focusX ?? 0.5;
  const fy = layer.focusY ?? 0.5;
  const dx = (w - dw) * fx;
  const dy = (h - dh) * fy;

  const trace: Trace = (c) => traceMask(c, layer.mask, w, h, layer.radius);

  // outer glow behind the photo
  if (layer.glow && !layer.glow.inset) drawOuterGlow(ctx, trace, layer.glow, scale);

  // shadow follows the mask silhouette: draw the mask filled with shadow first
  if (layer.shadow && layer.mask !== 'none') {
    ctx.save();
    setShadow(ctx, layer.shadow, scale);
    maskPath(ctx, layer.mask, w, h, layer.radius);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  maskPath(ctx, layer.mask, w, h, layer.radius);
  ctx.clip();
  const f = layer.filters;
  if (f) {
    const parts: string[] = [];
    if (f.brightness !== undefined && f.brightness !== 1) parts.push(`brightness(${f.brightness})`);
    if (f.contrast !== undefined && f.contrast !== 1) parts.push(`contrast(${f.contrast})`);
    if (f.saturate !== undefined && f.saturate !== 1) parts.push(`saturate(${f.saturate})`);
    if (f.grayscale) parts.push(`grayscale(${f.grayscale})`);
    if (f.blur) parts.push(`blur(${f.blur * scale}px)`);
    if (parts.length && 'filter' in ctx) ctx.filter = parts.join(' ');
  }
  if (layer.shadow && layer.mask === 'none') setShadow(ctx, layer.shadow, scale);
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();

  // inner shadow / inner glow / bevel / grain, clipped to the mask and sitting on the photo
  drawInnerEffects(ctx, trace, w, h, { innerShadow: layer.innerShadow, glow: layer.glow, bevel: layer.bevel }, scale);
  if (layer.texture) drawSurfaceTexture(ctx, trace, w, h, layer.texture, opts);

  if (layer.stroke?.width) {
    ctx.save();
    maskPath(ctx, layer.mask, w, h, layer.radius);
    applyStroke(ctx, layer.stroke, box);
    ctx.restore();
  }
}

function drawShape(ctx: Ctx2D, layer: ShapeLayer, opts: RenderOptions) {
  const scale = opts.scale ?? 1;
  const w = layer.width;
  const h = layer.height;
  const box: Box = { x: 0, y: 0, width: w, height: h };
  const closed = layer.shape !== 'line' && !(layer.shape === 'polygon' && !(layer.points?.length));
  const trace: Trace = (c) => traceShape(c, layer, w, h);

  // outer glow behind the fill (bloom spills out, real fill painted over it)
  if (closed && layer.glow && !layer.glow.inset) drawOuterGlow(ctx, trace, layer.glow, scale);

  ctx.beginPath();
  if (layer.shape === 'line') {
    const pts = layer.points ?? [
      [0, 0.5],
      [1, 0.5],
    ];
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px * w, py * h) : ctx.lineTo(px * w, py * h)));
  } else {
    traceShape(ctx, layer, w, h);
  }
  const fill = layer.shape === 'line' ? null : makeFill(ctx, layer.fill, box);
  if (fill) {
    ctx.save();
    setShadow(ctx, layer.shadow, scale);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }
  if (layer.stroke) {
    ctx.save();
    if (!fill) setShadow(ctx, layer.shadow, scale);
    if (layer.shape === 'line') ctx.lineCap = 'square';
    applyStroke(ctx, layer.stroke, box);
    ctx.restore();
  }

  // inner shadow / inner glow / bevel / grain, all on the closed surface
  if (closed) {
    drawInnerEffects(ctx, trace, w, h, { innerShadow: layer.innerShadow, glow: layer.glow, bevel: layer.bevel }, scale);
    if (layer.texture) drawSurfaceTexture(ctx, trace, w, h, layer.texture, opts);
  }
}

function drawVector(ctx: Ctx2D, layer: VectorLayer, scale: number) {
  const P2D = (globalThis as { Path2D?: new (d: string) => unknown }).Path2D ?? (ctx.__Path2D as (new (d: string) => unknown) | undefined);
  if (!P2D) return;
  const [vx, vy, vw, vh] = layer.viewBox;
  const sx = layer.width / (vw || 1);
  const sy = layer.height / (vh || 1);
  let path: unknown;
  try {
    path = new P2D(layer.path);
  } catch {
    return;
  }
  ctx.save();
  ctx.scale(sx, sy);
  ctx.translate(-vx, -vy);
  const box: Box = { x: vx, y: vy, width: vw, height: vh };
  const fill = makeFill(ctx, layer.fill, box);
  // outer glow halo (neon frames / icons); drawn behind the real fill
  if (fill && layer.glow && !layer.glow.inset && layer.glow.blur) {
    const gc = typeof layer.glow.color === 'string' ? layer.glow.color : '#FFFFFF';
    ctx.save();
    ctx.globalAlpha *= layer.glow.opacity ?? 1;
    ctx.shadowColor = gc;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = gc;
    const passes = 1 + Math.round(layer.glow.spread ?? 0);
    for (let i = 0; i < passes; i++) {
      ctx.shadowBlur = layer.glow.blur * scale;
      ctx.fill(path, layer.fillRule ?? 'nonzero');
    }
    ctx.restore();
  }
  if (fill) {
    ctx.save();
    setShadow(ctx, layer.shadow, scale);
    ctx.fillStyle = fill;
    ctx.fill(path, layer.fillRule ?? 'nonzero');
    ctx.restore();
  }
  if (layer.stroke?.width) {
    const s = makeFill(ctx, layer.stroke.color, box);
    if (s) {
      ctx.strokeStyle = s;
      ctx.lineWidth = layer.stroke.width / Math.max(sx, sy);
      ctx.lineJoin = 'round';
      ctx.stroke(path);
    }
  }
  ctx.restore();
}

const MAX_PATTERN_CELLS = 150_000;

function drawPattern(ctx: Ctx2D, layer: PatternLayer, opts: RenderOptions) {
  const w = layer.width;
  const h = layer.height;
  const color = typeof layer.color === 'string' ? layer.color : '#FFFFFF';
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  // Cost control: never draw more than MAX_PATTERN_CELLS primitives, however small the spacing or large the box.
  let sp = Math.max(1, layer.spacing ?? 24);
  const cells = (w / sp) * (h / sp);
  if (cells > MAX_PATTERN_CELLS) sp *= Math.sqrt(cells / MAX_PATTERN_CELLS);
  const size = layer.size ?? 1;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  // glow (e.g. neon grid floors); applied per primitive drawn below
  setShadow(ctx, layer.shadow, opts.scale ?? 1);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size;
  switch (layer.pattern) {
    case 'grid':
      ctx.beginPath();
      for (let x = 0; x <= w; x += sp) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y <= h; y += sp) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      break;
    case 'dots':
      for (let y = sp / 2; y < h; y += sp)
        for (let x = sp / 2; x < w; x += sp) {
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fill();
        }
      break;
    case 'halftone': {
      // dot radius grows toward the bottom-right
      for (let y = sp / 2; y < h; y += sp)
        for (let x = sp / 2; x < w; x += sp) {
          const t = (x / w + y / h) / 2;
          const r = size * t * 2;
          if (r < 0.2) continue;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      break;
    }
    case 'scanlines':
      for (let y = 0; y < h; y += sp) ctx.fillRect(0, y, w, size);
      break;
    case 'diagonal':
      ctx.beginPath();
      for (let i = -h; i < w + h; i += sp) {
        ctx.moveTo(i, h);
        ctx.lineTo(i + h, 0);
      }
      ctx.stroke();
      break;
    case 'checker':
      for (let y = 0, r = 0; y < h; y += sp, r++)
        for (let x = (r % 2) * sp; x < w; x += sp * 2) ctx.fillRect(x, y, sp, sp);
      break;
    case 'perspective-grid': {
      // vaporwave floor: horizon at top of box, lines converge to centre
      const vpX = w / 2;
      const lines = Math.max(4, Math.round(w / sp));
      ctx.beginPath();
      for (let i = -lines; i <= lines * 2; i++) {
        const bx = (i / lines) * w;
        ctx.moveTo(vpX, 0);
        ctx.lineTo(bx, h);
      }
      const rows = Math.max(4, Math.round(h / (sp / 2)));
      for (let j = 1; j <= rows; j++) {
        const t = Math.pow(j / rows, 2.2);
        ctx.moveTo(0, t * h);
        ctx.lineTo(w, t * h);
      }
      ctx.stroke();
      break;
    }
    case 'noise': {
      // grain: render a small seeded tile and repeat it (keeps 4K exports cheap)
      const rand = seeded(layer.seed ?? 1);
      const tile = 128;
      const make = opts.createCanvas ?? defaultCreateCanvas;
      const c = make ? make(tile, tile) : null;
      if (c) {
        const tctx = c.getContext('2d');
        tctx.fillStyle = color;
        const count = Math.round(tile * tile * 0.18);
        for (let i = 0; i < count; i++) {
          tctx.globalAlpha = rand();
          tctx.fillRect(Math.floor(rand() * tile), Math.floor(rand() * tile), size, size);
        }
        const pat = ctx.createPattern(c, 'repeat');
        if (pat) {
          ctx.fillStyle = pat;
          ctx.fillRect(0, 0, w, h);
        }
      }
      break;
    }
  }
  ctx.restore();
}

function drawWidget(ctx: Ctx2D, layer: WidgetLayer, opts: RenderOptions) {
  const now = opts.now ?? Date.now();
  const frame = widgetText(layer, now, opts.time, opts.data);
  const w = layer.width;
  const h = layer.height;
  const family = String(layer.fontFamily);
  const box: Box = { x: 0, y: 0, width: w, height: h };
  const fill = makeFill(ctx, layer.fill, box) ?? '#FFFFFF';
  const scale = opts.scale ?? 1;
  ctx.textBaseline = 'middle';

  const fitFont = (text: string, maxW: number, size: number) => {
    let s = size;
    ctx.font = cssFont(family, layer.fontWeight ?? 700, s);
    const spacing = (layer.letterSpacing ?? 0) * s;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
    let mw = measure(ctx, text, spacing);
    while (mw > maxW && s > 6) {
      s *= 0.92;
      ctx.font = cssFont(family, layer.fontWeight ?? 700, s);
      const sp = (layer.letterSpacing ?? 0) * s;
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${sp}px`;
      mw = measure(ctx, text, sp);
    }
    return mw;
  };

  const put = (text: string, alpha = 1, yMid = h / 2, size = layer.fontSize, maxW = w) => {
    const t = applyCase(text, layer.transform);
    const mw = fitFont(t, maxW, size);
    let x = 0;
    if (layer.align === 'center') x = (w - mw) / 2;
    else if (layer.align === 'right') x = w - mw;
    ctx.save();
    ctx.globalAlpha *= alpha;
    setShadow(ctx, layer.shadow, scale);
    if (layer.stroke?.width) {
      const s = makeFill(ctx, layer.stroke.color, box);
      if (s) {
        ctx.strokeStyle = s;
        ctx.lineWidth = layer.stroke.width * 2;
        ctx.lineJoin = 'round';
        ctx.strokeText(t, x, yMid);
      }
    }
    ctx.fillStyle = fill;
    ctx.textAlign = 'left';
    ctx.fillText(t, x, yMid);
    ctx.restore();
  };

  if (layer.widget === 'ticker' && frame.ticker) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    const t = applyCase(frame.ticker.text, layer.transform);
    ctx.font = cssFont(family, layer.fontWeight ?? 700, layer.fontSize);
    const spacing = (layer.letterSpacing ?? 0) * layer.fontSize;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
    const stripW = Math.max(1, measure(ctx, t, spacing) + spacing);
    const off = frame.ticker.offset % stripW;
    ctx.fillStyle = fill;
    ctx.textAlign = 'left';
    for (let x = -off; x < w; x += stripW) ctx.fillText(t, x, h / 2);
    ctx.restore();
    return;
  }

  if (layer.widget === 'goal-bar' && frame.goal) {
    const barH = Math.max(6, h * 0.34);
    const barY = h - barH;
    const track = makeFill(ctx, layer.track ?? 'rgba(255,255,255,0.15)', box);
    const accent = makeFill(ctx, layer.accent ?? '#C6FF3D', box);
    const r = barH / 2;
    if (track) {
      ctx.fillStyle = track;
      roundRectPath(ctx, 0, barY, w, barH, r);
      ctx.fill();
    }
    if (accent && frame.goal.progress > 0) {
      ctx.fillStyle = accent;
      roundRectPath(ctx, 0, barY, Math.max(barH, w * frame.goal.progress), barH, r);
      ctx.fill();
    }
    const labelSize = Math.min(layer.fontSize, (h - barH) * 0.8);
    const saveAlign = layer.align;
    (layer as { align: string }).align = 'left';
    put(frame.goal.label, 1, (h - barH) / 2, labelSize, w * 0.65);
    if (frame.goal.numbers) {
      (layer as { align: string }).align = 'right';
      put(frame.goal.numbers, 0.85, (h - barH) / 2, labelSize, w * 0.35);
    }
    (layer as { align: string }).align = saveAlign;
    return;
  }

  if (frame.prevText !== undefined && frame.mix !== undefined) {
    // rotator transition: 'fade' = pure crossfade, 'slide' = clipped vertical slide, default = subtle drift
    const transition = (layer.config as { transition?: unknown } | undefined)?.transition;
    const travel = transition === 'fade' ? 0 : transition === 'slide' ? 0.6 : 0.15;
    if (transition === 'slide') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
    }
    put(frame.prevText, 1 - frame.mix, h / 2 - frame.mix * h * travel);
    put(frame.text, frame.mix, h / 2 + (1 - frame.mix) * h * travel);
    if (transition === 'slide') ctx.restore();
    return;
  }
  put(frame.text);
}

function drawEffect(ctx: Ctx2D, layer: EffectLayer, opts: RenderOptions) {
  const frame = opts.effectFrames?.get(layer.id);
  if (frame && (frame.width ?? 0) > 0 && (frame.height ?? 0) > 0) {
    // live frame from the browser effect runtime, stretched to the layer box
    ctx.drawImage(frame, 0, 0, layer.width, layer.height);
    return;
  }
  drawEffectFallback(ctx, layer, opts);
}

/* ------------------------------------------------------------------ watermark */

function drawWatermark(ctx: Ctx2D, width: number, height: number) {
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  const size = Math.max(18, Math.round(Math.min(width, height) / 14));
  ctx.font = cssFont('JetBrains Mono', 700, size);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${size * 0.15}px`;
  ctx.textBaseline = 'middle';
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 9);
  const text = 'WKEYCLUB  PREVIEW  ';
  const tw = ctx.measureText(text).width;
  const diag = Math.hypot(width, height);
  for (let y = -diag / 2; y < diag / 2; y += size * 3.2) {
    for (let x = -diag / 2 - ((y / (size * 3.2)) % 2) * (tw / 2); x < diag / 2; x += tw) {
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
  }
  ctx.restore();
  // corner badge
  ctx.save();
  const bs = Math.max(14, Math.round(Math.min(width, height) / 36));
  ctx.font = cssFont('JetBrains Mono', 700, bs);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  const label = 'PREVIEW · UNLOCK TO EXPORT';
  const lw = ctx.measureText(label).width;
  ctx.fillStyle = '#C6FF3D';
  ctx.fillRect(width - lw - bs * 2.2, height - bs * 2.6, lw + bs * 1.4, bs * 1.8);
  ctx.fillStyle = '#0B0B0C';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, width - lw - bs * 1.5, height - bs * 1.7);
  ctx.restore();
}

/* ------------------------------------------------------------------ main */

/**
 * Render a resolved artboard. The caller sizes the canvas to (width*scale, height*scale).
 */
export function renderArtboard(ctx: Ctx2D, artboard: ResolvedArtboard, opts: RenderOptions = {}): void {
  const scale = opts.scale ?? 1;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, artboard.width, artboard.height);
  const full: Box = { x: 0, y: 0, width: artboard.width, height: artboard.height };
  if (!opts.transparentBackground && !artboard.transparent && artboard.background !== undefined) {
    const bg = makeFill(ctx, artboard.background, full);
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, artboard.width, artboard.height);
    }
  }

  for (const layer of artboard.layers) {
    if (layer.visible === false) continue;
    if (opts.hideLayerIds?.has(layer.id)) continue;
    if (!Number.isFinite(layer.width) || !Number.isFinite(layer.height) || layer.width > 65536 || layer.height > 65536) continue;
    const anim = animationState(layer.animation, opts.time, layer);
    if (anim.alpha <= 0.001) continue;
    ctx.save();
    ctx.globalAlpha = (layer.opacity ?? 1) * anim.alpha;
    const op = BLEND[layer.blend ?? 'normal'] ?? layer.blend;
    try {
      ctx.globalCompositeOperation = op;
    } catch {
      /* unsupported blend */
    }
    const cx = layer.x + layer.width / 2 + anim.dx;
    const cy = layer.y + layer.height / 2 + anim.dy;
    ctx.translate(cx, cy);
    const rot = (layer.rotation ?? 0) + anim.rotation;
    if (rot) ctx.rotate((rot * Math.PI) / 180);
    if (anim.scale !== 1) ctx.scale(anim.scale, anim.scale);
    ctx.translate(-layer.width / 2, -layer.height / 2);
    if (anim.marquee) {
      ctx.beginPath();
      ctx.rect(0, 0, layer.width, layer.height);
      ctx.clip();
      ctx.translate(-anim.marquee * layer.width, 0);
    }
    try {
      switch (layer.type) {
        case 'text':
          drawText(ctx, layer, scale, anim);
          if (anim.marquee) {
            ctx.translate(layer.width, 0);
            drawText(ctx, layer, scale, anim);
          }
          break;
        case 'image':
          drawImage(ctx, layer, opts);
          break;
        case 'shape':
        case 'vector':
        case 'pattern':
          // marquee on decoration (scanline / stripe drift): draw a second copy one box-width over so it tiles seamlessly
          for (let copy = 0; copy < (anim.marquee ? 2 : 1); copy++) {
            if (copy) ctx.translate(layer.width, 0);
            if (layer.type === 'shape') drawShape(ctx, layer, opts);
            else if (layer.type === 'vector') drawVector(ctx, layer, scale);
            else drawPattern(ctx, layer, opts);
          }
          break;
        case 'widget':
          drawWidget(ctx, layer, opts);
          break;
        case 'effect':
          drawEffect(ctx, layer, opts);
          break;
      }
    } catch (err) {
      // one malformed layer must never break the whole render
      if (typeof console !== 'undefined') console.warn(`[renderer] layer ${layer.id} failed`, err);
    }
    clearShadow(ctx);
    ctx.restore();
  }

  // artboard-level light + texture, over everything (skipped on transparent exports so alpha stays clean)
  const artboardEffects = !opts.transparentBackground && !artboard.transparent;
  if (artboardEffects && artboard.vignette) drawVignette(ctx, artboard.width, artboard.height, artboard.vignette as Vignette, scale);
  if (artboardEffects && artboard.texture) drawArtboardTexture(ctx, artboard.width, artboard.height, artboard.texture as Texture, opts);

  if (opts.watermark) drawWatermark(ctx, artboard.width, artboard.height);
  ctx.restore();
}
