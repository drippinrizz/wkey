import 'server-only';
import { serverEnv } from '@/lib/env';
import { rateLimit } from '@/server/rate-limit';
import { HttpError, badRequest } from '@/server/http';
import { MAX_UPLOAD_BYTES, inspectImage, storeGeneratedImage, type UploadedAsset } from './uploads';
import { sniffImage } from './image-sniff';

/** remove.bg calls per user per day (metered API — cost control). */
export const CUTOUT_DAILY_LIMIT = 15;

export function cutoutAvailable(): boolean {
  return !!serverEnv().removeBgApiKey;
}

/**
 * Server-side background removal through remove.bg (only when REMOVE_BG_API_KEY is set).
 * The client falls back to in-browser segmentation on 501.
 */
export async function removeBackground(userId: string, file: Blob): Promise<UploadedAsset> {
  const key = serverEnv().removeBgApiKey;
  if (!key) throw new HttpError(501, 'not_configured', 'Server background removal is not configured');
  await rateLimit(`cutout:${userId}`, 5, 60);
  await rateLimit(`cutout-day:${userId}`, CUTOUT_DAILY_LIMIT, 86400);
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, 'too_large', 'Images must be under 15 MB');
  const buf = Buffer.from(await file.arrayBuffer());
  const sniff = sniffImage(buf);
  if (!sniff) throw badRequest('Only PNG, JPEG or WebP images');
  const check = await inspectImage(buf, sniff.mime);
  if ('problem' in check) throw new HttpError(422, 'invalid_image', check.problem);

  const form = new FormData();
  form.append('image_file', new Blob([new Uint8Array(buf)], { type: sniff.mime }), 'image');
  form.append('size', 'auto');
  form.append('format', 'png');
  const res = await fetch('https://api.remove.bg/v1.0/removebg', { method: 'POST', headers: { 'X-Api-Key': key }, body: form, signal: AbortSignal.timeout(30_000) });
  if (res.status === 402 || res.status === 429) throw new HttpError(503, 'cutout_busy', 'Background removal is temporarily unavailable');
  if (!res.ok) {
    console.error('[cutout] remove.bg failed', res.status, (await res.text().catch(() => '')).slice(0, 200));
    throw new HttpError(502, 'cutout_failed', 'Background removal failed for this image');
  }
  const out = Buffer.from(await res.arrayBuffer());
  return storeGeneratedImage(userId, out, 'cutout', 'cutout.png');
}
