import 'server-only';
import { cache } from 'react';
import { CATEGORIES, type Template } from '@wkey/templates';
import { listProducts, listCategories, getProductsByIds, type ProductQuery } from '@/server/catalog';
import { listTemplates, getTemplate } from '@/server/templates';
import type { Category, Product, TemplateRow } from '@/server/types';

/**
 * Storefront read helpers. Catalog reads never take a page down: if the database is
 * unreachable we log and render the empty state (pages are built to handle empty catalogs).
 */
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[store] ${label} failed:`, err instanceof Error ? err.message : err);
    return fallback;
  }
}

export const products = (q: ProductQuery = {}) => safe('listProducts', () => listProducts(q), [] as Product[]);

export const templates = (opts: { kind?: string; style?: string } = {}) => safe('listTemplates', () => listTemplates(opts), [] as TemplateRow[]);

/** DB categories, falling back to the built-in CATEGORIES list when the table is empty. */
export const storeCategories = cache(async (): Promise<Category[]> => {
  const rows = await safe('listCategories', () => listCategories(), [] as Category[]);
  if (rows.length) return rows;
  return CATEGORIES.map((c, i) => ({ id: c.slug, slug: c.slug, name: c.name, tagline: c.tagline, description: '', sort: i, seoTitle: c.seoTitle, seoDescription: c.seoDescription }));
});

export async function storeCategory(slug: string): Promise<Category | null> {
  const all = await storeCategories();
  const hit = all.find((c) => c.slug === slug);
  if (hit) return hit;
  const builtin = CATEGORIES.find((c) => c.slug === slug);
  return builtin ? { id: builtin.slug, slug, name: builtin.name, tagline: builtin.tagline, description: '', sort: 99, seoTitle: builtin.seoTitle, seoDescription: builtin.seoDescription } : null;
}

/** Templates for several kinds, merged in kind order (gallery on tool pages). */
export async function templatesForKinds(kinds: string[]): Promise<TemplateRow[]> {
  const lists = await Promise.all(kinds.map((kind) => templates({ kind })));
  return lists.flat();
}

/** Same style first, then same category, excluding the product itself (and bundle parts). */
export async function relatedProducts(p: Product, limit = 4): Promise<Product[]> {
  const exclude = new Set([p.id, ...p.bundleProductIds]);
  const [byStyle, byCategory] = await Promise.all([
    p.style ? products({ style: p.style, limit: 12 }) : Promise.resolve([] as Product[]),
    p.categorySlug ? products({ category: p.categorySlug, limit: 12 }) : Promise.resolve([] as Product[]),
  ]);
  const out: Product[] = [];
  for (const x of [...byStyle, ...byCategory]) {
    if (exclude.has(x.id) || out.some((o) => o.id === x.id)) continue;
    out.push(x);
    if (out.length >= limit) break;
  }
  if (out.length < limit) {
    for (const x of await products({ featured: true, limit: 12 })) {
      if (exclude.has(x.id) || out.some((o) => o.id === x.id)) continue;
      out.push(x);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** Template definitions for a product page's file list (missing or unreadable ones are skipped). */
export async function productTemplates(ids: string[]): Promise<Template[]> {
  const unique = [...new Set(ids)].slice(0, 40);
  const defs = await Promise.all(unique.map((id) => safe(`getTemplate ${id}`, () => getTemplate(id), null as Template | null)));
  return defs.filter((t): t is Template => !!t);
}

export const bundleParts = (p: Product) => safe('bundleParts', () => getProductsByIds(p.bundleProductIds), [] as Product[]);

export interface HeroTemplate {
  id: string;
  name: string;
  kind: string;
  style: string;
  tier: 'free' | 'premium';
  template: Template;
}

const HERO_KINDS = ['stream-screen', 'thumbnail', 'closing-card'];

/** How well a template demonstrates Brand Vault inheritance (handle + primary color bound). */
export function heroScore(t: Template): number {
  const binds = new Set(t.fields.map((f) => f.bind).filter(Boolean));
  let s = 0;
  if (binds.has('brand.handle') || binds.has('brand.name')) s += 2;
  if (binds.has('brand.colors.primary')) s += 2;
  if (binds.has('brand.colors.accent') || binds.has('brand.colors.secondary')) s += 1;
  const ab = t.artboards[0];
  if (ab && !ab.transparent) s += 1;
  return s;
}

/** Up to 3 templates for the homepage live preview: one per hero kind, best Brand-Vault demo first. */
export async function heroTemplates(): Promise<HeroTemplate[]> {
  return safe(
    'heroTemplates',
    async () => {
      const rows = (await listTemplates()).filter((r) => HERO_KINDS.includes(r.kind));
      const picked: HeroTemplate[] = [];
      for (const kind of HERO_KINDS) {
        const candidates = rows.filter((r) => r.kind === kind).slice(0, 8);
        const defs = (await Promise.all(candidates.map((r) => getTemplate(r.id).catch(() => null)))).filter((t): t is Template => !!t);
        const best = defs.map((t) => ({ t, s: heroScore(t) })).sort((a, b) => b.s - a.s)[0];
        if (best && best.s >= 2) {
          const row = candidates.find((r) => r.id === best.t.id)!;
          picked.push({ id: row.id, name: row.name, kind: row.kind, style: row.style, tier: row.tier, template: best.t });
        }
      }
      return picked;
    },
    [],
  );
}
