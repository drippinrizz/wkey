/**
 * Server-side rendering with @napi-rs/canvas (prebuilt Skia, no system deps).
 * Used by the export worker and preview generation scripts.
 */
import { createCanvas, GlobalFonts, Path2D, loadImage } from '@napi-rs/canvas';
import path from 'node:path';
import fs from 'node:fs';
import { FONTS, collectImageSources, getFont, type ResolvedArtboard } from '@wkey/templates';
import { renderArtboard } from './render';
import { setFontFaceResolver } from './text';
import { loadImages } from './images';
import type { RenderOptions } from './types';

let fontsRegistered = false;

export function registerNodeFonts(fontsDir: string): void {
  if (fontsRegistered) return;
  const g = globalThis as { Path2D?: unknown };
  if (!g.Path2D) g.Path2D = Path2D;
  const registered = new Set<string>();
  for (const font of FONTS) {
    for (const file of font.files) {
      const p = path.join(fontsDir, file.file);
      if (!fs.existsSync(p)) continue;
      GlobalFonts.registerFromPath(p, font.family);
      // one family name per file: Skia here does not pick weight/style inside a family
      GlobalFonts.registerFromPath(p, nodeFaceName(font.family, file.weight, file.style === 'italic'));
      registered.add(nodeFaceName(font.family, file.weight, file.style === 'italic'));
    }
  }
  setFontFaceResolver((family, weight, italic) => {
    const font = getFont(family);
    if (!font) return null;
    const styled = font.files.filter((f) => (f.style === 'italic') === italic);
    const pool = styled.length ? styled : font.files;
    let best = pool[0];
    for (const f of pool) if (Math.abs(f.weight - weight) < Math.abs(best.weight - weight)) best = f;
    const face = nodeFaceName(font.family, best.weight, best.style === 'italic');
    return registered.has(face) ? { face, italic: best.style === 'italic' } : null;
  });
  fontsRegistered = true;
}

/** Unique family name a single font file is registered under in Node. */
export function nodeFaceName(family: string, weight: number, italic: boolean): string {
  return `WK ${family} ${weight}${italic ? ' Italic' : ''}`;
}

export type RasterFormat = 'png' | 'jpg' | 'webp';

export interface NodeRenderOptions extends Omit<RenderOptions, 'images' | 'createCanvas'> {
  format?: RasterFormat;
  /** 0..100 for jpg/webp */
  quality?: number;
  /** returns image bytes for a src, or null if not allowed / not found. NEVER fetch arbitrary URLs here (SSRF). */
  loadImageBytes?: (src: string) => Promise<Buffer | Uint8Array | null>;
  /** hard cap on output pixels (cost control) */
  maxPixels?: number;
}

export const DEFAULT_MAX_PIXELS = 3840 * 2160 * 2;

export async function renderToBuffer(artboard: ResolvedArtboard, opts: NodeRenderOptions = {}): Promise<{ buffer: Buffer; width: number; height: number; ms: number }> {
  const started = Date.now();
  const g = globalThis as { Path2D?: unknown };
  if (!g.Path2D) g.Path2D = Path2D;
  let scale = opts.scale ?? 1;
  const maxPixels = opts.maxPixels ?? DEFAULT_MAX_PIXELS;
  if (artboard.width * artboard.height * scale * scale > maxPixels) {
    scale = Math.sqrt(maxPixels / (artboard.width * artboard.height));
  }
  const width = Math.round(artboard.width * scale);
  const height = Math.round(artboard.height * scale);
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  const images = await loadImages(collectImageSources(artboard), async (src) => {
    if (!opts.loadImageBytes) return null;
    const bytes = await opts.loadImageBytes(src);
    return bytes ? loadImage(Buffer.from(bytes)) : null;
  });

  const format = opts.format ?? 'png';
  const opaque = format === 'jpg';
  if (opaque && (artboard.transparent || artboard.background === undefined)) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
  }

  renderArtboard(ctx, artboard, {
    ...opts,
    scale,
    images,
    createCanvas: (w, h) => createCanvas(w, h),
  });

  let buffer: Buffer;
  if (format === 'jpg') buffer = await canvas.encode('jpeg', opts.quality ?? 92);
  else if (format === 'webp') buffer = await canvas.encode('webp', opts.quality ?? 90);
  else buffer = await canvas.encode('png');
  return { buffer, width, height, ms: Date.now() - started };
}
