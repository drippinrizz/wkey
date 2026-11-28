'use client';
/**
 * Browser-side studio utilities: JSON API calls, font loading, image resolution
 * (asset:// → signed URL, local:// → IndexedDB, static paths direct) and uploads.
 */
import { collectImageSources, fontFaceCss, nearestWeight, resolveArtboard, type ProjectDocument, type ResolvedArtboard, type Template, type BrandProfile, type ResolveOptions } from '@wkey/templates';
import { renderArtboard, type RenderOptions } from '@wkey/renderer';
import { getLocalImage } from './local-store';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export async function api<T>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(url, {
    ...rest,
    headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...(rest.headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? `Request failed (${res.status})`, e?.details);
  }
  return data as T;
}

/* ------------------------------------------------------------------ fonts */

let fontCssInjected = false;
export function ensureFontFaces() {
  if (fontCssInjected || typeof document === 'undefined') return;
  fontCssInjected = true;
  const style = document.createElement('style');
  style.dataset.wkFonts = '1';
  style.textContent = fontFaceCss('/fonts');
  document.head.appendChild(style);
}

const fontLoads = new Map<string, Promise<unknown>>();

/** CSS font specs (with style + weight) an artboard needs. Used for both loading and checking. */
export function fontSpecs(artboard: ResolvedArtboard): string[] {
  const wanted = new Set<string>(['700 32px "JetBrains Mono"']);
  for (const l of artboard.layers) {
    if ((l.type === 'text' || l.type === 'widget') && typeof l.fontFamily === 'string') {
      const w = nearestWeight(l.fontFamily, l.fontWeight ?? (l.type === 'widget' ? 700 : 400));
      wanted.add(`${l.type === 'text' && l.italic ? 'italic ' : ''}${w} 32px "${l.fontFamily}"`);
    }
  }
  return [...wanted].sort();
}

/** Load every family/weight used by a resolved artboard. Resolves when ready (or failed). */
export function loadArtboardFonts(artboard: ResolvedArtboard): Promise<void> {
  ensureFontFaces();
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return Promise.all(
    fontSpecs(artboard).map((spec) => {
      let p = fontLoads.get(spec);
      if (!p) {
        p = document.fonts.load(spec).catch(() => null);
        fontLoads.set(spec, p);
      }
      return p;
    }),
  ).then(() => undefined);
}

export function fontsReadySync(artboard: ResolvedArtboard): boolean {
  if (typeof document === 'undefined' || !document.fonts) return true;
  return fontSpecs(artboard).every((spec) => {
    try {
      return document.fonts.check(spec);
    } catch {
      return true;
    }
  });
}

/* ------------------------------------------------------------------ images */

const ASSET = /^asset:\/\/([0-9a-f-]{36})$/i;
type Entry = { at: number; promise: Promise<HTMLImageElement | null> };
const imageCache = new Map<string, Entry>();
const SIGNED_TTL_MS = 45 * 60 * 1000;

function loadImg(url: string, cross: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (cross) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function resolveImage(src: string): Promise<HTMLImageElement | null> {
  const m = src.match(ASSET);
  if (m) {
    try {
      const { url } = await api<{ url: string }>(`/api/assets/${m[1]}/url`);
      return loadImg(url, true);
    } catch {
      return null;
    }
  }
  if (src.startsWith('local://')) {
    const blob = await getLocalImage(src.slice('local://'.length));
    return blob ? loadImg(URL.createObjectURL(blob), false) : null;
  }
  if (src.startsWith('/') && !src.startsWith('//')) return loadImg(src, false);
  if (src.startsWith('blob:') || src.startsWith('data:image/')) return loadImg(src, false);
  return null; // external URLs are never loaded (matches server policy)
}

export function getImage(src: string): Promise<HTMLImageElement | null> {
  const hit = imageCache.get(src);
  if (hit && (!ASSET.test(src) || Date.now() - hit.at < SIGNED_TTL_MS)) return hit.promise;
  const promise = resolveImage(src).then((img) => {
    loaded.set(src, img);
    return img;
  });
  imageCache.set(src, { at: Date.now(), promise });
  return promise;
}

/** Settled images by src (null = failed). Lets redraws happen synchronously. */
const loaded = new Map<string, HTMLImageElement | null>();
const inflight = new Set<string>();

/** Synchronously available images (for immediate redraws); loads the rest and calls `onLoaded`. */
export function imagesFor(artboard: ResolvedArtboard, onLoaded: () => void): Map<string, HTMLImageElement> {
  const out = new Map<string, HTMLImageElement>();
  for (const src of collectImageSources(artboard)) {
    const img = loaded.get(src);
    if (img) out.set(src, img);
    if (!loaded.has(src) && !inflight.has(src)) {
      inflight.add(src);
      void getImage(src).then(() => {
        inflight.delete(src);
        onLoaded();
      });
    }
  }
  return out;
}

/** Forget a src (e.g. after replacing an image) so it is fetched again. */
export function forgetImage(src: string) {
  imageCache.delete(src);
  loaded.delete(src);
}

/* ------------------------------------------------------------------ one-shot renders */

export interface PreviewOptions extends Omit<RenderOptions, 'images' | 'scale'> {
  /** max output width in CSS px */
  width: number;
  dpr?: number;
  resolve?: ResolveOptions;
}

/** Resolve + load fonts/images + draw into a canvas sized to fit `width`. */
export async function renderPreview(canvas: HTMLCanvasElement, template: Template, doc: ProjectDocument | null, brand: BrandProfile | null, opts: PreviewOptions): Promise<ResolvedArtboard> {
  const resolved = resolveArtboard(template, doc, doc?.brandSync === false ? null : brand, opts.resolve);
  await loadArtboardFonts(resolved);
  const images = new Map<string, HTMLImageElement>();
  await Promise.all(
    collectImageSources(resolved).map(async (src) => {
      const img = await getImage(src);
      if (img) images.set(src, img);
    }),
  );
  const dpr = opts.dpr ?? Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const scale = (opts.width / resolved.width) * dpr;
  canvas.width = Math.max(1, Math.round(resolved.width * scale));
  canvas.height = Math.max(1, Math.round(resolved.height * scale));
  const ctx = canvas.getContext('2d')!;
  renderArtboard(ctx, resolved, { ...opts, scale, images });
  return resolved;
}

/* ------------------------------------------------------------------ uploads */

export const MAX_CLIENT_DIMENSION = 2560;
export const ACCEPT_IMAGES = 'image/png,image/jpeg,image/webp';

/** Downscale to ≤ 2560 px on the long side. PNG/WebP keep alpha (PNG out), JPEG stays JPEG. */
export async function downscaleImage(file: Blob): Promise<Blob> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new ApiError(400, 'bad_type', 'Use a PNG, JPEG or WebP image');
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new ApiError(400, 'bad_image', 'That image could not be read');
  const long = Math.max(bitmap.width, bitmap.height);
  if (long <= MAX_CLIENT_DIMENSION && file.size <= 8 * 1024 * 1024) {
    bitmap.close();
    return file;
  }
  const k = Math.min(1, MAX_CLIENT_DIMENSION / long);
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * k);
  c.height = Math.round(bitmap.height * k);
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, type, 0.9));
  if (!out) throw new ApiError(500, 'encode', 'Could not process the image');
  return out;
}

export interface UploadedImage {
  assetId: string;
  url: string;
  width: number;
  height: number;
}

export async function uploadImage(file: Blob, purpose: 'upload' | 'brand' | 'cutout' = 'upload', filename = 'image'): Promise<UploadedImage> {
  const blob = await downscaleImage(file);
  const { assetId, uploadUrl } = await api<{ assetId: string; uploadUrl: string }>('/api/uploads', {
    method: 'POST',
    json: { filename, contentType: blob.type, bytes: blob.size, purpose },
  });
  const put = await fetch(uploadUrl, { method: 'PUT', body: blob, headers: { 'content-type': blob.type } });
  if (!put.ok) throw new ApiError(put.status, 'upload_failed', 'Upload failed — check your connection and try again');
  return api<UploadedImage>(`/api/uploads/${assetId}/complete`, { method: 'POST' });
}

export function isSignInError(e: unknown) {
  return e instanceof ApiError && e.status === 401;
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Something went wrong';
}
