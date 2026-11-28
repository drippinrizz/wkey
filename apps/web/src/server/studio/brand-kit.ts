import 'server-only';
import { BrandProfileSchema, StyleKey, type BrandProfile } from '@wkey/templates';
import { sql } from '@/server/db';
import { saveBrand } from '@/server/brand';
import { HttpError, badRequest } from '@/server/http';
import type { SessionUser } from '@/server/auth';
import { classifyImageSrc, ownedAssetKey } from './export-core';
import { createProject } from './projects';

/** Image refs in the Brand Vault must be the user's own assets or static WKeyClub assets. */
export async function validateBrandImages(userId: string, brand: BrandProfile): Promise<void> {
  for (const [key, src] of [['logoUrl', brand.logoUrl], ['avatarUrl', brand.avatarUrl]] as const) {
    if (!src) continue;
    const c = classifyImageSrc(src);
    if (c.kind === 'refused') throw badRequest(`${key === 'logoUrl' ? 'Logo' : 'Avatar'} must be an uploaded image`);
    if (c.kind === 'asset' && !(await ownedAssetKey(sql, userId, c.id))) throw badRequest(`${key === 'logoUrl' ? 'Logo' : 'Avatar'} image not found`);
  }
}

export async function saveBrandVault(userId: string, input: unknown): Promise<BrandProfile> {
  const parsed = BrandProfileSchema.safeParse(input);
  if (!parsed.success) throw badRequest('Invalid brand profile', parsed.error.flatten());
  await validateBrandImages(userId, parsed.data);
  return saveBrand(userId, parsed.data);
}

/** Kinds included in "Generate my kit", in display order. */
export const KIT_KINDS = ['thumbnail', 'stream-screen', 'closing-card', 'overlay'] as const;

/** Create one project per kit kind for a style (prefers free templates). Returns created project ids. */
export async function generateKit(user: SessionUser, styleInput: string): Promise<{ projectIds: string[]; kinds: string[] }> {
  const style = StyleKey.safeParse(styleInput);
  if (!style.success) throw badRequest('Unknown style');
  const rows = await sql<{ id: string; kind: string; name: string }[]>`
    select distinct on (kind) id, kind, name from templates
    where status = 'published' and style = ${style.data} and kind in ${sql([...KIT_KINDS])}
    order by kind, (tier = 'free') desc, sort asc, name asc`;
  if (!rows.length) throw new HttpError(404, 'not_found', 'No templates in this style yet. Try another style.');
  const ordered = KIT_KINDS.map((k) => rows.find((r) => r.kind === k)).filter((r): r is (typeof rows)[number] => !!r);
  const projectIds: string[] = [];
  for (const r of ordered) projectIds.push((await createProject(user, { templateId: r.id, name: `${r.name} (kit)` })).id);
  return { projectIds, kinds: ordered.map((r) => r.kind) };
}

