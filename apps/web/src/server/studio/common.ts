import 'server-only';
import { z } from 'zod';
import type { Template } from '@wkey/templates';
import { sql } from '@/server/db';
import { getTemplate } from '@/server/templates';
import { productsForTemplate } from '@/server/catalog';
import { canUseTemplate } from '@/server/entitlements';
import { notFound } from '@/server/http';
import type { SessionUser } from '@/server/auth';
import { resolvePublicDir } from './export-core';

export const uuid = z.uuid();

/** Throw 404 for anything that isn't a uuid (avoids postgres cast errors and id probing). */
export function assertUuid(id: string, what = 'Resource'): string {
  if (!uuid.safeParse(id).success) throw notFound(what);
  return id.toLowerCase();
}

export interface UnlockProduct {
  slug: string;
  name: string;
  priceCents: number;
}

export interface StudioTemplate {
  template: Template;
  tier: 'free' | 'premium';
  status: 'draft' | 'published' | 'archived';
}

/**
 * Template for the studio. Drafts are visible to admins only; archived templates still load
 * for pinned existing projects (`allowArchived`).
 */
export async function loadStudioTemplate(
  id: string,
  opts: { version?: number; user?: Pick<SessionUser, 'role'> | null; allowArchived?: boolean } = {},
): Promise<StudioTemplate | null> {
  if (!/^[a-z0-9][a-z0-9-]{2,80}$/.test(id)) return null;
  const [row] = await sql<{ tier: 'free' | 'premium'; status: StudioTemplate['status'] }[]>`select tier, status from templates where id = ${id}`;
  if (!row) return null;
  if (row.status === 'draft' && opts.user?.role !== 'admin') return null;
  if (row.status === 'archived' && !opts.allowArchived) return null;
  let template: Template | null = null;
  try {
    template = await getTemplate(id, opts.version);
    if (!template && opts.version) template = await getTemplate(id);
  } catch (err) {
    console.error('[studio] invalid template definition', id, err);
    return null;
  }
  if (!template) return null;
  return { template, tier: row.tier, status: row.status };
}

export async function unlockProductsFor(templateId: string): Promise<UnlockProduct[]> {
  const products = await productsForTemplate(templateId);
  return products.map((p) => ({ slug: p.slug, name: p.name, priceCents: p.priceCents }));
}

export async function templateAccess(userId: string | null, templateId: string, tier: 'free' | 'premium') {
  const entitled = tier === 'free' ? true : userId ? await canUseTemplate(userId, templateId) : false;
  return { entitled, unlockProducts: entitled ? [] : await unlockProductsFor(templateId) };
}

let publicDirCache: string | null = null;
export function publicDir(): string {
  return (publicDirCache ??= resolvePublicDir());
}
