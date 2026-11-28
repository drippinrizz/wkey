import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { SOCIAL_PLATFORMS } from '@wkey/templates';
import { serverEnv } from '@/lib/env';
import { sql } from '../db';
import { hmac, randomToken, safeEqual } from '../crypto';
import { HttpError, badRequest, notFound } from '../http';
import { getBrand } from '../brand';
import { storage } from '../storage';
import { KitSlug, MediaKitData, slugify, type KitPlatform, type MediaKitLayout } from '@/lib/media-kit/schema';

/**
 * Media kits: CRUD (owner-scoped), public lookup by slug (published only), and image resolution that
 * never exposes storage keys (they contain the owner's user id).
 */

export const MAX_KITS_PER_USER = 10;
const IMAGE_URL_TTL = 60 * 60;
const IMAGE_WINDOW_MS = 15 * 60 * 1000;

interface KitRow {
  id: string;
  user_id: string;
  slug: string;
  published: boolean;
  template_id: string | null;
  data: unknown;
  created_at: Date;
  updated_at: Date;
}

export interface OwnerKit {
  id: string;
  slug: string;
  published: boolean;
  data: MediaKitData;
  createdAt: string;
  updatedAt: string;
  /** signed, displayable profile image URL (or null) */
  imageUrl: string | null;
  publicUrl: string;
}

export interface KitSummary {
  id: string;
  slug: string;
  title: string;
  displayName: string;
  layout: MediaKitLayout;
  published: boolean;
  updatedAt: string;
}

export function parseKitData(raw: unknown): MediaKitData {
  const parsed = MediaKitData.safeParse(raw ?? {});
  if (parsed.success) return parsed.data;
  // never 500 on a stale row: fall back section by section
  const r = (raw ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(MediaKitData.shape)) {
    const one = MediaKitData.safeParse({ [key]: r[key] });
    if (one.success) out[key] = (one.data as Record<string, unknown>)[key];
  }
  return MediaKitData.parse(out);
}

export function kitPublicUrl(slug: string): string {
  return `${serverEnv().siteUrl}/kit/${slug}`;
}

/* ------------------------------------------------------------------ images */

function imageSig(kitId: string, ref: string, exp: number) {
  return hmac(`${kitId}:${ref}:${exp}`, 'kit-image');
}

/** A displayable URL for the kit's profile image. asset:// → signed proxy URL (no storage key exposed). */
export function kitImageUrl(kitId: string, ref: string): string | null {
  if (!ref) return null;
  if (ref.startsWith('/template-assets/') || ref.startsWith('/previews/')) return ref;
  if (!ref.startsWith('asset://')) return null;
  const exp = Math.floor((Math.floor(Date.now() / IMAGE_WINDOW_MS) * IMAGE_WINDOW_MS + IMAGE_URL_TTL * 1000) / 1000);
  return `/api/media-kits/${kitId}/image?e=${exp}&s=${imageSig(kitId, ref, exp)}`;
}

/** Bytes of an owner-owned asset:// image or a bundled static image. Never fetches remote URLs (SSRF). */
export async function loadImageBytes(ownerId: string, ref: string): Promise<{ bytes: Buffer; mime: string } | null> {
  const asset = /^asset:\/\/([0-9a-f-]{36})$/i.exec(ref);
  if (asset) {
    const [row] = await sql<{ storage_key: string; mime: string }[]>`
      select storage_key, mime from user_assets where id = ${asset[1]} and user_id = ${ownerId} and status = 'ready'`;
    if (!row || !row.mime.startsWith('image/')) return null;
    const bytes = await storage().get(row.storage_key);
    return bytes ? { bytes, mime: row.mime } : null;
  }
  const stat = /^\/(template-assets|previews)\/([\w./-]+)$/.exec(ref);
  if (stat && !stat[2].includes('..')) {
    const root = path.resolve(process.cwd().endsWith(path.join('apps', 'web')) ? '.' : 'apps/web', 'public', stat[1]);
    const file = path.resolve(root, stat[2]);
    if (!file.startsWith(root + path.sep)) return null;
    try {
      const bytes = await fs.readFile(file);
      const ext = path.extname(file).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : '';
      return mime ? { bytes, mime } : null;
    } catch {
      return null;
    }
  }
  return null;
}

/** For GET /api/media-kits/[id]/image — verifies the signature and that the ref is still the kit's image. */
export async function getSignedKitImage(kitId: string, exp: string | null, sig: string | null) {
  if (!z.uuid().safeParse(kitId).success || !exp || !sig) return null;
  const e = parseInt(exp, 10);
  if (!Number.isFinite(e) || e * 1000 < Date.now()) return null;
  const [row] = await sql<{ user_id: string; data: unknown }[]>`select user_id, data from media_kits where id = ${kitId}`;
  if (!row) return null;
  const ref = parseKitData(row.data).identity.image;
  if (!ref || !safeEqual(sig, imageSig(kitId, ref, e))) return null;
  return loadImageBytes(row.user_id, ref);
}

/* ------------------------------------------------------------------ reads */

function toOwnerKit(row: KitRow): OwnerKit {
  const data = parseKitData(row.data);
  return {
    id: row.id,
    slug: row.slug,
    published: row.published,
    data,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    imageUrl: kitImageUrl(row.id, data.identity.image),
    publicUrl: kitPublicUrl(row.slug),
  };
}

export async function listKits(userId: string): Promise<KitSummary[]> {
  const rows = await sql<KitRow[]>`select * from media_kits where user_id = ${userId} order by updated_at desc limit ${MAX_KITS_PER_USER}`;
  return rows.map((r) => {
    const d = parseKitData(r.data);
    return { id: r.id, slug: r.slug, title: d.title, displayName: d.identity.displayName, layout: d.layout, published: r.published, updatedAt: r.updated_at.toISOString() };
  });
}

export async function getOwnedKit(userId: string, id: string): Promise<OwnerKit> {
  if (!z.uuid().safeParse(id).success) throw notFound('Media kit');
  const [row] = await sql<KitRow[]>`select * from media_kits where id = ${id} and user_id = ${userId}`;
  if (!row) throw notFound('Media kit');
  return toOwnerKit(row);
}

export interface PublicKit {
  id: string;
  ownerId: string;
  slug: string;
  data: MediaKitData;
  updatedAt: Date;
  imageUrl: string | null;
  published: boolean;
}

export async function getPublishedKitBySlug(slug: string): Promise<PublicKit | null> {
  const parsed = KitSlug.safeParse(slug);
  if (!parsed.success) return null;
  const [row] = await sql<KitRow[]>`select * from media_kits where slug = ${parsed.data} and published`;
  if (!row) return null;
  const data = parseKitData(row.data);
  return { id: row.id, ownerId: row.user_id, slug: row.slug, data, updatedAt: row.updated_at, imageUrl: kitImageUrl(row.id, data.identity.image), published: row.published };
}

/** PDF access: the owner always; anyone else only if published. */
export async function getKitForPdf(id: string, viewerId: string | null): Promise<PublicKit | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await sql<KitRow[]>`select * from media_kits where id = ${id}`;
  if (!row) return null;
  if (!row.published && row.user_id !== viewerId) return null;
  const data = parseKitData(row.data);
  return { id: row.id, ownerId: row.user_id, slug: row.slug, data, updatedAt: row.updated_at, imageUrl: kitImageUrl(row.id, data.identity.image), published: row.published };
}

/* ------------------------------------------------------------------ writes */

async function uniqueSlug(base: string): Promise<string> {
  let stem = slugify(base);
  if (stem.length < 3 || !KitSlug.safeParse(stem).success) stem = `kit-${stem}`.replace(/-+$/, '');
  if (!KitSlug.safeParse(stem).success) stem = 'media-kit';
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 ? stem : `${stem.slice(0, 32)}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4) || i}`;
    if (!KitSlug.safeParse(candidate).success) continue;
    const taken = await sql`select 1 from media_kits where slug = ${candidate}`;
    if (!taken.length) return candidate;
  }
  return `kit-${Date.now().toString(36)}`;
}

const BRAND_TO_KIT: Partial<Record<(typeof SOCIAL_PLATFORMS)[number], KitPlatform>> = {
  twitch: 'twitch',
  youtube: 'youtube',
  kick: 'kick',
  tiktok: 'tiktok',
  instagram: 'instagram',
  x: 'x',
  discord: 'discord',
};

/** Starts from the Brand Vault: names, handles and image only — never numbers. */
async function initialData(userId: string, title?: string): Promise<MediaKitData> {
  const brand = await getBrand(userId);
  const platforms = SOCIAL_PLATFORMS.filter((p) => BRAND_TO_KIT[p] && brand.socials[p]).map((p) => ({ platform: BRAND_TO_KIT[p]!, handle: brand.socials[p] }));
  const image = /^asset:\/\/[0-9a-f-]{36}$/i.test(brand.avatarUrl) ? brand.avatarUrl : /^asset:\/\/[0-9a-f-]{36}$/i.test(brand.logoUrl) ? brand.logoUrl : '';
  return MediaKitData.parse({
    title: title ?? (brand.name ? `${brand.name} media kit` : 'Media kit'),
    identity: { displayName: brand.name, handle: brand.handle, tagline: brand.tagline, image },
    platforms,
  });
}

export async function createKit(userId: string, input: { title?: string } = {}): Promise<OwnerKit> {
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from media_kits where user_id = ${userId}`;
  if (n >= MAX_KITS_PER_USER) throw new HttpError(409, 'limit_reached', `You can keep up to ${MAX_KITS_PER_USER} media kits.`);
  const data = await initialData(userId, input.title);
  const slug = await uniqueSlug(data.identity.handle || data.identity.displayName || 'media-kit');
  const [row] = await sql<KitRow[]>`
    insert into media_kits (user_id, slug, published, template_id, data)
    values (${userId}, ${slug}, false, ${data.layout}, ${sql.json(data as never)})
    returning *`;
  return toOwnerKit(row);
}

export const UpdateKitInput = z
  .object({
    data: z.unknown().optional(),
    slug: z.string().max(60).optional(),
    published: z.boolean().optional(),
  })
  .strict();

export async function updateKit(userId: string, id: string, input: z.infer<typeof UpdateKitInput>): Promise<OwnerKit> {
  const current = await getOwnedKit(userId, id);
  let data: MediaKitData | undefined;
  if (input.data !== undefined) {
    const parsed = MediaKitData.safeParse(input.data);
    if (!parsed.success) throw badRequest('Please fix the highlighted fields', { issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
    data = parsed.data;
    if (data.identity.image && data.identity.image !== current.data.identity.image && data.identity.image.startsWith('asset://')) {
      const ok = await sql`select 1 from user_assets where id = ${data.identity.image.slice(8)} and user_id = ${userId} and status = 'ready'`;
      if (!ok.length) throw badRequest('That image is not in your uploads');
    }
  }
  let slug: string | undefined;
  if (input.slug !== undefined && input.slug !== current.slug) {
    const parsed = KitSlug.safeParse(input.slug);
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid address', { field: 'slug' });
    slug = parsed.data;
    const taken = await sql`select 1 from media_kits where slug = ${slug} and id <> ${id}`;
    if (taken.length) throw new HttpError(409, 'slug_taken', 'That address is already taken', { field: 'slug' });
  }
  const finalData = data ?? current.data;
  if (input.published === true && !finalData.identity.displayName && !finalData.identity.handle) {
    throw badRequest('Add a display name or handle before publishing', { field: 'identity.displayName' });
  }
  try {
    const [row] = await sql<KitRow[]>`
      update media_kits set
        data = ${data ? sql.json(data as never) : sql`data`},
        template_id = ${data ? data.layout : sql`template_id`},
        slug = ${slug ?? sql`slug`},
        published = ${input.published ?? sql`published`}
      where id = ${id} and user_id = ${userId}
      returning *`;
    if (!row) throw notFound('Media kit');
    return toOwnerKit(row);
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw new HttpError(409, 'slug_taken', 'That address is already taken', { field: 'slug' });
    throw err;
  }
}

export async function deleteKit(userId: string, id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) throw notFound('Media kit');
  const rows = await sql`delete from media_kits where id = ${id} and user_id = ${userId} returning id`;
  if (!rows.length) throw notFound('Media kit');
}

/** Brand Vault values used by layouts (colors + fonts only). */
export async function kitBrand(ownerId: string) {
  const b = await getBrand(ownerId);
  return { colors: b.colors, fonts: b.fonts };
}
export type KitBrand = Awaited<ReturnType<typeof kitBrand>>;
