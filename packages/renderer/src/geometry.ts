import type { Layer } from '@wkey/templates';
import type { Point } from './types';

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Convert artboard point to layer-local coords (origin top-left of the unrotated box). */
export function toLocalPoint(layer: Pick<Layer, 'x' | 'y' | 'width' | 'height' | 'rotation'>, p: Point): Point {
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const a = -rad(layer.rotation || 0);
  const dx = p.x - cx;
  const dy = p.y - cy;
  return {
    x: dx * Math.cos(a) - dy * Math.sin(a) + layer.width / 2,
    y: dx * Math.sin(a) + dy * Math.cos(a) + layer.height / 2,
  };
}

/** The four corners of a (possibly rotated) layer box in artboard space: tl, tr, br, bl. */
export function layerCorners(layer: Pick<Layer, 'x' | 'y' | 'width' | 'height' | 'rotation'>): Point[] {
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const a = rad(layer.rotation || 0);
  const hw = layer.width / 2;
  const hh = layer.height / 2;
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([x, y]) => ({ x: cx + x * Math.cos(a) - y * Math.sin(a), y: cy + x * Math.sin(a) + y * Math.cos(a) }));
}

export function layerAabb(layer: Pick<Layer, 'x' | 'y' | 'width' | 'height' | 'rotation'>) {
  const pts = layerCorners(layer);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/**
 * Topmost layer under the point. Pass `filter` to skip e.g. locked layers.
 * Layers are bottom → top, so iterate in reverse.
 */
export function hitTest(layers: Layer[], p: Point, filter: (l: Layer) => boolean = () => true): Layer | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (!filter(l) || l.visible === false) continue;
    const local = toLocalPoint(l, p);
    const pad = 4;
    if (local.x >= -pad && local.y >= -pad && local.x <= l.width + pad && local.y <= l.height + pad) return l;
  }
  return null;
}
