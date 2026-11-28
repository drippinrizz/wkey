'use client';
/**
 * In-browser person segmentation fallback for "Remove background" when the server has no
 * remove.bg key. @mediapipe/tasks-vision is loaded lazily from its official CDN only when the
 * user clicks the button (no bundle cost, no npm dependency). Best on people / webcam shots.
 */
const VERSION = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

type Mask = { width: number; height: number; getAsFloat32Array(): Float32Array; close(): void };
type Segmenter = { segment(img: HTMLImageElement | HTMLCanvasElement): { confidenceMasks?: Mask[]; close?(): void } };

let segmenter: Promise<Segmenter> | null = null;

// a real dynamic import of a URL, invisible to the bundler
const importUrl = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, unknown>>;

async function getSegmenter(): Promise<Segmenter> {
  segmenter ??= (async () => {
    const vision = (await importUrl(`${CDN}/vision_bundle.mjs`)) as {
      FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
      ImageSegmenter: { createFromOptions(fs: unknown, opts: unknown): Promise<Segmenter> };
    };
    const fileset = await vision.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    const opts = (delegate: 'GPU' | 'CPU') => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
    try {
      return await vision.ImageSegmenter.createFromOptions(fileset, opts('GPU'));
    } catch {
      return vision.ImageSegmenter.createFromOptions(fileset, opts('CPU'));
    }
  })();
  try {
    return await segmenter;
  } catch (e) {
    segmenter = null;
    throw e;
  }
}

/** Returns a transparent PNG with everything but the person removed. */
export async function segmentPerson(img: HTMLImageElement): Promise<Blob> {
  const seg = await getSegmenter();
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const result = seg.segment(canvas);
  const mask = result.confidenceMasks?.[0];
  if (!mask) throw new Error('No person found in this image');
  const conf = mask.getAsFloat32Array();
  const data = ctx.getImageData(0, 0, w, h);
  const mw = mask.width;
  const mh = mask.height;
  let kept = 0;
  for (let y = 0; y < h; y++) {
    const my = Math.min(mh - 1, Math.floor((y / h) * mh));
    for (let x = 0; x < w; x++) {
      const mx = Math.min(mw - 1, Math.floor((x / w) * mw));
      // soft edge: remap confidence 0.35..0.75 → 0..1
      const c = Math.max(0, Math.min(1, (conf[my * mw + mx] - 0.35) / 0.4));
      if (c > 0.5) kept++;
      data.data[(y * w + x) * 4 + 3] = Math.round(data.data[(y * w + x) * 4 + 3] * c);
    }
  }
  mask.close();
  result.close?.();
  if (kept < w * h * 0.01) throw new Error('No person found. Background removal works on photos of people, like webcam shots.');
  ctx.putImageData(data, 0, 0);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Could not encode the cut-out');
  return blob;
}
