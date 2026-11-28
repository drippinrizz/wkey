import 'server-only';
import { z } from 'zod';
import { sql } from '@/server/db';
import { storage } from '@/server/storage';
import { rateLimit } from '@/server/rate-limit';
import { HttpError, badRequest, notFound } from '@/server/http';
import { assertUuid } from './common';
import { ACCEPTED_IMAGE_MIMES, extForMime, sniffImage, type ImageMime } from './image-sniff';

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 8192;
/** Per-user storage quota across uploads, brand assets, cut-outs and exports. */
export const USER_STORAGE_QUOTA_BYTES = 500 * 1024 * 1024;

export const UploadBody = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.enum(ACCEPTED_IMAGE_MIMES as [ImageMime, ...ImageMime[]], { message: 'Only PNG, JPEG or WebP images' }),
  bytes: z.number().int().positive().max(MAX_UPLOAD_BYTES, `Images must be under ${MAX_UPLOAD_BYTES / 1024 / 1024} MB`),
  purpose: z.enum(['upload', 'brand', 'cutout']).default('upload'),
});

export interface UploadedAsset {
  assetId: string;
  url: string;
  width: number;
  height: number;
}

export async function storageUsed(userId: string): Promise<number> {
  const [{ total }] = await sql<{ total: string | null }[]>`
    select coalesce(sum(bytes), 0)::bigint as total from user_assets where user_id = ${userId} and status in ('pending', 'ready')`;
  return Number(total ?? 0);
}

/** Pending reservations that were never completed are released after an hour (object + row). */
async function sweepStalePending(userId: string) {
  const stale = await sql<{ id: string; storage_key: string }[]>`
    update user_assets set status = 'deleted', bytes = 0
    where user_id = ${userId} and status = 'pending' and created_at < now() - interval '1 hour'
    returning id, storage_key`;
  for (const a of stale) await storage().delete(a.storage_key).catch(() => {});
}

async function assertQuota(userId: string, adding: number) {
  const used = await storageUsed(userId);
  if (used + adding > USER_STORAGE_QUOTA_BYTES) {
    throw new HttpError(413, 'storage_quota', `Storage full (${Math.round(used / 1048576)} MB of ${USER_STORAGE_QUOTA_BYTES / 1048576} MB). Delete old projects or exports to free space.`);
  }
}

function safeName(filename: string) {
  return filename.replace(/[^\w.\- ]+/g, '_').slice(0, 120);
}

/** Step 1: reserve an asset row + presigned PUT URL. The storage key never derives from the filename. */
export async function createUpload(userId: string, body: z.infer<typeof UploadBody>): Promise<{ assetId: string; uploadUrl: string }> {
  await rateLimit(`uploads:${userId}`, 30, 60);
  await sweepStalePending(userId);
  await assertQuota(userId, body.bytes);
  const [{ id }] = await sql<{ id: string }[]>`select gen_random_uuid() as id`;
  const key = `users/${userId}/uploads/${id}.${extForMime(body.contentType)}`;
  await sql`
    insert into user_assets (id, user_id, kind, status, storage_key, filename, mime, bytes, meta)
    values (${id}, ${userId}, ${body.purpose}, 'pending', ${key}, ${safeName(body.filename)}, ${body.contentType}, ${body.bytes}, ${sql.json({ declaredBytes: body.bytes } as never)})`;
  // size is signed into the URL: the client must upload exactly the declared bytes (quota is honest)
  const uploadUrl = await storage().uploadUrl(key, body.contentType, 300, { contentLength: body.bytes });
  return { assetId: id, uploadUrl };
}

/**
 * Validate stored bytes against the declaration: size, magic bytes (must match the declared type),
 * header dimensions ≤ 8192 px and a real decode. Returns the problem, or null if valid.
 */
export async function inspectImage(buf: Buffer, declaredMime: string): Promise<{ problem: string } | { width: number; height: number }> {
  if (buf.length > MAX_UPLOAD_BYTES) return { problem: 'File is larger than 15 MB' };
  const sniff = sniffImage(buf);
  if (!sniff) return { problem: 'Not a PNG, JPEG or WebP image' };
  if (sniff.mime !== declaredMime) return { problem: `File content is ${sniff.mime}, not ${declaredMime}` };
  if (!sniff.width || !sniff.height || sniff.width > MAX_IMAGE_DIMENSION || sniff.height > MAX_IMAGE_DIMENSION) return { problem: `Images must be at most ${MAX_IMAGE_DIMENSION}px on each side` };
  try {
    const { loadImage } = await import('@napi-rs/canvas');
    const img = await loadImage(buf);
    if (!img.width || !img.height) return { problem: 'Image could not be decoded' };
    return { width: img.width, height: img.height };
  } catch {
    return { problem: 'Image could not be decoded' };
  }
}

/** Step 2: verify the uploaded object and mark the asset ready (or rejected + deleted). */
export async function completeUpload(userId: string, assetId: string): Promise<UploadedAsset> {
  assertUuid(assetId, 'Upload');
  const [asset] = await sql<{ id: string; status: string; storage_key: string; mime: string; width: number | null; height: number | null }[]>`
    select id, status, storage_key, mime, width, height from user_assets where id = ${assetId} and user_id = ${userId} and kind in ('upload', 'brand', 'cutout')`;
  if (!asset) throw notFound('Upload');
  if (asset.status === 'ready') return { assetId: asset.id, url: `asset://${asset.id}`, width: asset.width ?? 0, height: asset.height ?? 0 };
  if (asset.status !== 'pending') throw badRequest('That upload was rejected. Try another file.');

  const s = storage();
  const head = await s.head(asset.storage_key);
  if (!head) throw badRequest('Upload not received yet');
  const reject = async (problem: string): Promise<never> => {
    await s.delete(asset.storage_key).catch(() => {});
    await sql`update user_assets set status = 'rejected', bytes = 0, meta = meta || ${sql.json({ problem } as never)} where id = ${asset.id}`;
    throw new HttpError(422, 'invalid_image', problem);
  };
  if (head.bytes > MAX_UPLOAD_BYTES) return reject('File is larger than 15 MB');
  const buf = await s.get(asset.storage_key);
  if (!buf) throw badRequest('Upload not received yet');
  const result = await inspectImage(buf, asset.mime);
  if ('problem' in result) return reject(result.problem);
  // Move the validated bytes to a final key that has no outstanding upload URL, so the object can't be
  // replaced after validation (the presigned PUT stays valid for its TTL).
  const finalKey = asset.storage_key.replace('/uploads/', '/assets/');
  await s.put(finalKey, buf, asset.mime);
  await sql`update user_assets set status = 'ready', storage_key = ${finalKey}, bytes = ${buf.length}, width = ${result.width}, height = ${result.height} where id = ${asset.id}`;
  await s.delete(asset.storage_key).catch(() => {});
  return { assetId: asset.id, url: `asset://${asset.id}`, width: result.width, height: result.height };
}

/** Server-generated asset (cut-outs). */
export async function storeGeneratedImage(userId: string, buf: Buffer, kind: 'cutout' | 'brand', filename: string): Promise<UploadedAsset> {
  await assertQuota(userId, buf.length);
  const sniff = sniffImage(buf);
  if (!sniff) throw new HttpError(502, 'bad_result', 'Processing returned an invalid image');
  const [{ id }] = await sql<{ id: string }[]>`select gen_random_uuid() as id`;
  const key = `users/${userId}/uploads/${id}.${extForMime(sniff.mime)}`;
  await storage().put(key, buf, sniff.mime);
  await sql`
    insert into user_assets (id, user_id, kind, status, storage_key, filename, mime, bytes, width, height)
    values (${id}, ${userId}, ${kind}, 'ready', ${key}, ${safeName(filename)}, ${sniff.mime}, ${buf.length}, ${sniff.width}, ${sniff.height})`;
  return { assetId: id, url: `asset://${id}`, width: sniff.width, height: sniff.height };
}

/** Signed display URL for an asset the user owns. */
export async function assetSignedUrl(userId: string, assetId: string): Promise<{ url: string; expiresIn: number }> {
  assertUuid(assetId, 'Asset');
  const [asset] = await sql<{ storage_key: string; filename: string | null }[]>`
    select storage_key, filename from user_assets where id = ${assetId} and user_id = ${userId} and status = 'ready'`;
  if (!asset) throw notFound('Asset');
  const expiresIn = 3600;
  return { url: await storage().downloadUrl(asset.storage_key, { ttlSeconds: expiresIn, inline: true, filename: asset.filename ?? undefined }), expiresIn };
}

export async function listAssets(userId: string, kinds: string[] = ['upload', 'cutout', 'brand'], limit = 60) {
  const rows = await sql<{ id: string; kind: string; filename: string | null; width: number | null; height: number | null; created_at: Date }[]>`
    select id, kind, filename, width, height, created_at from user_assets
    where user_id = ${userId} and status = 'ready' and kind in ${sql(kinds)}
    order by created_at desc limit ${limit}`;
  return rows.map((r) => ({ id: r.id, url: `asset://${r.id}`, kind: r.kind, filename: r.filename, width: r.width, height: r.height, createdAt: r.created_at.toISOString() }));
}
