import 'server-only';
import { z } from 'zod';
import { sql } from '@/server/db';
import { storage } from '@/server/storage';
import { rateLimit } from '@/server/rate-limit';
import { badRequest, forbidden, notFound, HttpError } from '@/server/http';
import { mapProduct } from '@/server/catalog';
import type { Product } from '@/server/types';
import { requireActiveSeller } from './sellers';

/**
 * Creator listings: `products` rows with creator_id set, gated by review_status.
 *   draft → (submit) → pending_review → approved (status=published) | rejected (back to editable)
 *   approved → (admin delist) → delisted (status=archived; prior buyers keep downloads)
 * Files are staged on product_files with the presigned PUT flow (status pending → ready).
 */

export const MAX_LISTING_FILES = 20;
export const MAX_FILE_BYTES = 200 * 1024 * 1024;
export const MAX_LISTING_BYTES = 1024 * 1024 * 1024;
export const MAX_PREVIEWS = 6;
export const MIN_PRICE_CENTS = 100;
export const MAX_PRICE_CENTS = 500_000;

/** Deliverable types creators can sell in v1. No executables, anywhere. */
const FILE_TYPES: Record<string, string[]> = {
  'application/zip': ['zip'],
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/webp': ['webp'],
  'image/gif': ['gif'],
  'image/svg+xml': ['svg'],
  'audio/mpeg': ['mp3'],
  'audio/wav': ['wav'],
  'audio/ogg': ['ogg'],
  'application/pdf': ['pdf'],
  'application/json': ['json'],
  'text/plain': ['txt', 'md', 'cfg'],
  'font/ttf': ['ttf'],
  'font/otf': ['otf'],
};
const BLOCKED_EXTS = new Set(['exe', 'msi', 'bat', 'cmd', 'sh', 'ps1', 'scr', 'com', 'jar', 'app', 'dmg', 'apk']);

export const CREATOR_KINDS = ['asset_pack', 'document'] as const;

export const ListingBody = z.object({
  name: z.string().trim().min(3).max(80),
  tagline: z.string().trim().max(140).default(''),
  description: z.string().trim().max(5000).default(''),
  kind: z.enum(CREATOR_KINDS).default('asset_pack'),
  priceCents: z.number().int().min(0).max(MAX_PRICE_CENTS),
  licenseType: z.enum(['standard', 'extended']).default('standard'),
  included: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
});
export const ListingPatchBody = ListingBody.partial();

export const ListingFileBody = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(1).max(100),
  bytes: z.number().int().positive().max(MAX_FILE_BYTES, 'Files must be under 200 MB'),
});

export interface ListingFile {
  id: string;
  filename: string;
  mime: string;
  bytes: number;
  status: 'pending' | 'ready';
}

export interface Listing {
  product: Product;
  reviewStatus: 'draft' | 'pending_review' | 'approved' | 'rejected' | 'delisted';
  rejectionReason: string | null;
  submittedAt: Date | null;
  files: ListingFile[];
  salesCount: number;
}

function assertPrice(cents: number) {
  if (cents !== 0 && (cents < MIN_PRICE_CENTS || cents > MAX_PRICE_CENTS)) {
    throw badRequest(`Price must be free or between $${MIN_PRICE_CENTS / 100} and $${MAX_PRICE_CENTS / 100}`);
  }
}

function ext(filename: string): string {
  return filename.toLowerCase().split('.').pop() ?? '';
}

export function validateListingFile(filename: string, contentType: string) {
  const e = ext(filename);
  if (BLOCKED_EXTS.has(e)) throw badRequest('Executable files are not allowed');
  const allowed = FILE_TYPES[contentType];
  if (!allowed) throw badRequest(`File type ${contentType} is not supported`);
  if (!allowed.includes(e)) throw badRequest(`Filename extension .${e} does not match ${contentType}`);
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'asset';
}

type ListingRow = { id: string; review_status: Listing['reviewStatus']; rejection_reason: string | null; submitted_at: Date | null; creator_id: string };

async function ownListingRow(userId: string, productId: string): Promise<ListingRow> {
  if (!/^[0-9a-f-]{36}$/i.test(productId)) throw notFound('Listing');
  const [row] = await sql<ListingRow[]>`
    select id, review_status, rejection_reason, submitted_at, creator_id from products
    where id = ${productId} and creator_id = ${userId}`;
  if (!row) throw notFound('Listing');
  return row;
}

function assertEditable(row: ListingRow) {
  if (row.review_status !== 'draft' && row.review_status !== 'rejected') {
    throw new HttpError(409, 'not_editable', 'This listing is locked while it is in review or live. Delist it first to make changes.');
  }
}

export async function createListing(userId: string, body: z.infer<typeof ListingBody>): Promise<{ id: string; slug: string }> {
  const seller = await requireActiveSeller(userId);
  await rateLimit(`listing-create:${userId}`, 10, 3600);
  assertPrice(body.priceCents);
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from products where creator_id = ${userId} and review_status <> 'delisted'`;
  if (n >= 50) throw badRequest('Listing limit reached (50)');
  const slug = `${slugify(body.name)}-${seller.handle}-${Math.random().toString(36).slice(2, 6)}`;
  const [row] = await sql<{ id: string; slug: string }[]>`
    insert into products (slug, name, tagline, description, kind, price_cents, license_type, included,
      status, creator_id, review_status, membership_included, media)
    values (${slug}, ${body.name}, ${body.tagline}, ${body.description}, ${body.kind}, ${body.priceCents},
      ${body.licenseType}, ${body.included}, 'draft', ${userId}, 'draft', false, '[]'::jsonb)
    returning id, slug`;
  return row;
}

export async function updateListing(userId: string, productId: string, patch: z.infer<typeof ListingPatchBody>): Promise<void> {
  const row = await ownListingRow(userId, productId);
  assertEditable(row);
  if (patch.priceCents !== undefined) assertPrice(patch.priceCents);
  await sql`
    update products set
      name = coalesce(${patch.name ?? null}, name),
      tagline = coalesce(${patch.tagline ?? null}, tagline),
      description = coalesce(${patch.description ?? null}, description),
      kind = coalesce(${patch.kind ?? null}, kind),
      price_cents = coalesce(${patch.priceCents ?? null}, price_cents),
      license_type = coalesce(${patch.licenseType ?? null}, license_type),
      included = coalesce(${patch.included ?? null}, included)
    where id = ${productId}`;
}

export async function deleteListing(userId: string, productId: string): Promise<void> {
  const row = await ownListingRow(userId, productId);
  assertEditable(row);
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from entitlements where product_id = ${productId}`;
  if (n > 0) throw badRequest('This listing has buyers and cannot be deleted. Ask support to delist it instead.');
  const files = await sql<{ storage_key: string }[]>`select storage_key from product_files where product_id = ${productId}`;
  await sql`delete from products where id = ${productId}`;
  const s = storage();
  for (const f of files) await s.delete(f.storage_key).catch(() => {});
}

export async function listListings(userId: string): Promise<Listing[]> {
  const rows = await sql<Record<string, unknown>[]>`
    select p.*, null as category_slug, null as category_name,
      '{}'::text[] as template_ids, '{}'::uuid[] as bundle_product_ids,
      p.review_status, p.rejection_reason, p.submitted_at,
      coalesce((select count(*)::int from entitlements e where e.product_id = p.id and e.revoked_at is null), 0) as sales_count
    from products p where p.creator_id = ${userId}
    order by p.created_at desc`;
  const ids = rows.map((r) => r.id as string);
  const files = ids.length
    ? await sql<{ id: string; product_id: string; filename: string; mime: string; bytes: string | number; status: 'pending' | 'ready' }[]>`
        select id, product_id, filename, mime, bytes, status from product_files where product_id in ${sql(ids)} order by created_at`
    : [];
  return rows.map((r) => ({
    product: mapProduct(r as never),
    reviewStatus: r.review_status as Listing['reviewStatus'],
    rejectionReason: r.rejection_reason as string | null,
    submittedAt: r.submitted_at as Date | null,
    salesCount: r.sales_count as number,
    files: files
      .filter((f) => f.product_id === r.id)
      .map((f) => ({ id: f.id, filename: f.filename, mime: f.mime, bytes: Number(f.bytes), status: f.status })),
  }));
}

export async function getListing(userId: string, productId: string): Promise<Listing> {
  await ownListingRow(userId, productId);
  const all = await listListings(userId);
  const found = all.find((l) => l.product.id === productId);
  if (!found) throw notFound('Listing');
  return found;
}

// ---------------------------------------------------------------- files (presigned PUT flow)

function safeName(filename: string) {
  return filename.replace(/[^\w.\- ]+/g, '_').slice(0, 120);
}

export async function createListingFileUpload(userId: string, productId: string, body: z.infer<typeof ListingFileBody>) {
  const row = await ownListingRow(userId, productId);
  assertEditable(row);
  await rateLimit(`listing-files:${userId}`, 60, 3600);
  validateListingFile(body.filename, body.contentType);
  const existing = await sql<{ n: number; total: string | null }[]>`
    select count(*)::int as n, sum(bytes)::bigint as total from product_files where product_id = ${productId}`;
  if (existing[0].n >= MAX_LISTING_FILES) throw badRequest(`At most ${MAX_LISTING_FILES} files per listing`);
  if (Number(existing[0].total ?? 0) + body.bytes > MAX_LISTING_BYTES) throw badRequest('Listing exceeds the 1 GB total size limit');
  const [{ id }] = await sql<{ id: string }[]>`select gen_random_uuid() as id`;
  const key = `products/${productId}/${id}/${safeName(body.filename)}`;
  await sql`
    insert into product_files (id, product_id, storage_key, filename, mime, bytes, status, uploaded_by)
    values (${id}, ${productId}, ${key}, ${safeName(body.filename)}, ${body.contentType}, ${body.bytes}, 'pending', ${userId})`;
  const uploadUrl = await storage().uploadUrl(key, body.contentType, 1800, { contentLength: body.bytes });
  return { fileId: id, uploadUrl };
}

export async function completeListingFile(userId: string, productId: string, fileId: string): Promise<ListingFile> {
  await ownListingRow(userId, productId);
  const [file] = await sql<{ id: string; storage_key: string; filename: string; mime: string; bytes: string | number; status: string }[]>`
    select id, storage_key, filename, mime, bytes, status from product_files where id = ${fileId} and product_id = ${productId}`;
  if (!file) throw notFound('File');
  if (file.status === 'ready') return { id: file.id, filename: file.filename, mime: file.mime, bytes: Number(file.bytes), status: 'ready' };
  const head = await storage().head(file.storage_key);
  if (!head) throw badRequest('Upload not received yet');
  if (head.bytes !== Number(file.bytes)) {
    await storage().delete(file.storage_key).catch(() => {});
    await sql`delete from product_files where id = ${fileId}`;
    throw badRequest('Uploaded size does not match the declared size. Try again.');
  }
  await sql`update product_files set status = 'ready' where id = ${fileId}`;
  return { id: file.id, filename: file.filename, mime: file.mime, bytes: Number(file.bytes), status: 'ready' };
}

export async function deleteListingFile(userId: string, productId: string, fileId: string): Promise<void> {
  const row = await ownListingRow(userId, productId);
  assertEditable(row);
  const [file] = await sql<{ storage_key: string }[]>`
    delete from product_files where id = ${fileId} and product_id = ${productId} returning storage_key`;
  if (!file) throw notFound('File');
  await storage().delete(file.storage_key).catch(() => {});
}

// ---------------------------------------------------------------- preview images

/** Copy a validated image the user already uploaded (user_assets) into the listing's public preview path. */
export async function attachPreview(userId: string, productId: string, assetId: string, alt = ''): Promise<void> {
  const row = await ownListingRow(userId, productId);
  assertEditable(row);
  const [asset] = await sql<{ storage_key: string; mime: string }[]>`
    select storage_key, mime from user_assets where id = ${assetId} and user_id = ${userId} and status = 'ready' and mime like 'image/%'`;
  if (!asset) throw notFound('Image');
  const [product] = await sql<{ media: { url: string; alt: string; kind: string }[] }[]>`select media from products where id = ${productId}`;
  const media = product.media ?? [];
  if (media.length >= MAX_PREVIEWS) throw badRequest(`At most ${MAX_PREVIEWS} preview images`);
  const bytes = await storage().get(asset.storage_key);
  if (!bytes) throw notFound('Image');
  const extension = asset.mime === 'image/png' ? 'png' : asset.mime === 'image/webp' ? 'webp' : 'jpg';
  const name = `${crypto.randomUUID()}.${extension}`;
  await storage().put(`products/${productId}/previews/${name}`, bytes, asset.mime);
  const next = [...media, { url: `/api/market/preview/${productId}/${name}`, alt: alt.slice(0, 140), kind: 'image' }];
  await sql`update products set media = ${sql.json(next as never)} where id = ${productId}`;
}

export async function removePreview(userId: string, productId: string, index: number): Promise<void> {
  const row = await ownListingRow(userId, productId);
  assertEditable(row);
  const [product] = await sql<{ media: { url: string }[] }[]>`select media from products where id = ${productId}`;
  const media = product.media ?? [];
  if (index < 0 || index >= media.length) throw notFound('Preview');
  const [removed] = media.splice(index, 1);
  await sql`update products set media = ${sql.json(media as never)} where id = ${productId}`;
  const m = /\/api\/market\/preview\/[0-9a-f-]{36}\/([\w.-]+)$/.exec(removed.url);
  if (m) await storage().delete(`products/${productId}/previews/${m[1]}`).catch(() => {});
}

/** Public preview bytes: only for listings that are visible (published) or being reviewed/owned. */
export async function previewDownloadUrl(productId: string, name: string, viewerId: string | null, isAdmin: boolean): Promise<string> {
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !/^[\w.-]{1,80}$/.test(name) || name.includes('..')) throw notFound('Preview');
  const [p] = await sql<{ status: string; creator_id: string | null }[]>`select status, creator_id from products where id = ${productId}`;
  if (!p) throw notFound('Preview');
  const visible = p.status === 'published' || isAdmin || (viewerId !== null && p.creator_id === viewerId);
  if (!visible) throw forbidden('Not available');
  return storage().downloadUrl(`products/${productId}/previews/${name}`, { ttlSeconds: 3600, inline: true });
}

// ---------------------------------------------------------------- submit

export async function submitListing(userId: string, productId: string): Promise<import('./ai-mod').ModerationResult> {
  const row = await ownListingRow(userId, productId);
  assertEditable(row);
  const [p] = await sql<{ description: string; price_cents: number; media: unknown[] }[]>`
    select description, price_cents, media from products where id = ${productId}`;
  assertPrice(p.price_cents);
  const [{ ready, pending }] = await sql<{ ready: number; pending: number }[]>`
    select count(*) filter (where status = 'ready')::int as ready, count(*) filter (where status = 'pending')::int as pending
    from product_files where product_id = ${productId}`;
  if (!ready) throw badRequest('Add at least one file before submitting');
  if (pending) throw badRequest('Some files have not finished uploading');
  if (!(p.media ?? []).length) throw badRequest('Add at least one preview image');
  if ((p.description ?? '').trim().length < 40) throw badRequest('Describe the asset in at least 40 characters');
  await sql`
    update products set review_status = 'pending_review', submitted_at = now(), rejection_reason = null
    where id = ${productId}`;
  // AI mod screens every submission: clean → published, violation → rejected with the reason,
  // uncertain → stays pending for a human moderator. Never throws into the submit flow.
  const { screenListing } = await import('./ai-mod');
  return screenListing(productId);
}
