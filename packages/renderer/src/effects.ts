import type { EffectLayer } from '@wkey/templates';
import type { Ctx2D, RenderOptions } from './types';

/**
 * Static 2D fallbacks for effect layers.
 *
 * The live versions of these effects are first-party browser runtime modules (WebGL / three.js)
 * in the web app, which hand the renderer per-layer frames via `RenderOptions.effectFrames`.
 * Everywhere those runtimes cannot run — server PNG exports, preview generation, browsers
 * without WebGL — the shared renderer draws the deterministic fallback below instead, so a
 * document containing an effect always renders.
 */

function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function cfgNumber(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : fallback;
}

function cfgColor(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.length > 0 ? v : fallback;
}

/** Facet grid is capped so a huge box can never explode render cost. */
const MAX_FACET_CELLS = 4000;

/**
 * paper-crumple fallback: a crumpled-paper-like facet texture.
 * A jittered grid of points triangulated into facets, each shaded a touch lighter or darker
 * than the paper tint — reads as creased paper in a single static frame.
 */
function drawPaperCrumpleFallback(ctx: Ctx2D, layer: EffectLayer) {
  const w = layer.width;
  const h = layer.height;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  const cfg = layer.config ?? {};
  const intensity = Math.max(0, Math.min(1, cfgNumber(cfg.intensity, 0.6)));
  const tint = cfgColor(cfg.tint, '#E8E4D8');
  const seed = Math.round(cfgNumber(cfg.seed, 7));

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);

  // jittered grid of crease vertices
  const target = Math.max(6, Math.round(10 + intensity * 8));
  let cols = target;
  let rows = Math.max(4, Math.round((target * h) / Math.max(1, w)));
  if (cols * rows > MAX_FACET_CELLS) {
    const k = Math.sqrt((cols * rows) / MAX_FACET_CELLS);
    cols = Math.max(2, Math.floor(cols / k));
    rows = Math.max(2, Math.floor(rows / k));
  }
  const rand = seeded(seed);
  const cw = w / cols;
  const ch = h / rows;
  const jitter = 0.42 * intensity;
  const px: number[][] = [];
  const py: number[][] = [];
  for (let r = 0; r <= rows; r++) {
    px.push([]);
    py.push([]);
    for (let c = 0; c <= cols; c++) {
      const edgeX = c === 0 || c === cols;
      const edgeY = r === 0 || r === rows;
      px[r].push(c * cw + (edgeX ? 0 : (rand() - 0.5) * 2 * jitter * cw));
      py[r].push(r * ch + (edgeY ? 0 : (rand() - 0.5) * 2 * jitter * ch));
    }
  }

  // facets: each grid cell splits into two triangles, shaded by a random "normal"
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const flip = rand() > 0.5;
      for (let t = 0; t < 2; t++) {
        const pts: [number, number][] = flip
          ? t === 0
            ? [[px[r][c], py[r][c]], [px[r][c + 1], py[r][c + 1]], [px[r + 1][c + 1], py[r + 1][c + 1]]]
            : [[px[r][c], py[r][c]], [px[r + 1][c + 1], py[r + 1][c + 1]], [px[r + 1][c], py[r + 1][c]]]
          : t === 0
            ? [[px[r][c], py[r][c]], [px[r][c + 1], py[r][c + 1]], [px[r + 1][c], py[r + 1][c]]]
            : [[px[r][c + 1], py[r][c + 1]], [px[r + 1][c + 1], py[r + 1][c + 1]], [px[r + 1][c], py[r + 1][c]]];
        const lum = (rand() - 0.5) * 2; // -1 dark crease .. 1 lit facet
        const a = Math.abs(lum) * (0.05 + 0.2 * intensity);
        ctx.fillStyle = lum >= 0 ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(0,0,0,${(a * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.lineTo(pts[2][0], pts[2][1]);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/**
 * Draw an effect layer without a live frame. Unknown effects (documents newer than this
 * renderer) fall back to a flat tint fill so nothing ever crashes or renders a hole.
 */
export function drawEffectFallback(ctx: Ctx2D, layer: EffectLayer, _opts: RenderOptions): void {
  switch (layer.effect) {
    case 'paper-crumple':
      drawPaperCrumpleFallback(ctx, layer);
      break;
    default: {
      const tint = cfgColor((layer.config ?? {}).tint, '#E8E4D8');
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, layer.width, layer.height);
    }
  }
}
