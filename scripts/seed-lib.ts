/**
 * Catalog seeding, importable by scripts/seed.ts (tsx) and by tests (vitest).
 * Runs outside Next.js: only `postgres` + `@wkey/templates` — never apps/web/src/server/*.
 *
 * Policy (safe to re-run any time):
 *   - Never deletes anything, and never touches rows the seed does not know about (admin-created rows).
 *   - Templates: code is the source of truth for catalog designs → definition/metadata are upserted,
 *     unless the DB already holds a NEWER version (published from the admin). Status is kept once a row exists.
 *   - Categories / products / promo codes: inserted when missing. Existing rows are left alone so admin edits
 *     (prices, copy, status) survive — pass { force: true } (`npm run db:seed -- --force`) to overwrite
 *     them from code.
 *   - Product → template links and bundle items are added when missing, never removed.
 */
import type postgres from 'postgres';
import { CATEGORIES, parseTemplate, previewPath, type Catalog, type ProductSeed, type Template } from '@wkey/templates';

type Sql = postgres.Sql;

export interface SeedOptions {
  force?: boolean;
  log?: (msg: string) => void;
}

export interface SeedSummary {
  categories: { inserted: number; updated: number };
  templates: { inserted: number; updated: number; skipped: number };
  products: { inserted: number; updated: number; skipped: number };
  productTemplates: number;
  bundleItems: number;
  promoCodes: { inserted: number; updated: number };
}

export const DEMO_PROMOS = [
  { code: 'LAUNCH20', description: 'Launch week: 20% off everything', kind: 'percent' as const, amount: 20, min_subtotal_cents: 0, per_user_limit: 1, max_redemptions: null as number | null },
  { code: 'CREATOR5', description: '$5 off orders of $15 or more', kind: 'fixed' as const, amount: 500, min_subtotal_cents: 1500, per_user_limit: 1, max_redemptions: null as number | null },
  // Welcome-crate signup reward (first-visit loot box). 15% off, one use per customer.
  { code: 'WELCOME15', description: 'Welcome crate: 15% off your first order', kind: 'percent' as const, amount: 15, min_subtotal_cents: 0, per_user_limit: 1, max_redemptions: null as number | null },
];

/** Default product media: main preview of every template, plus per-artboard previews for multi-artboard templates. */
export function defaultMedia(seed: ProductSeed, templates: Map<string, Template>): { url: string; alt: string; kind: 'image' | 'video' }[] {
  if (seed.media?.length) return seed.media;
  const media: { url: string; alt: string; kind: 'image' }[] = [];
  for (const tid of seed.templateIds) {
    const t = templates.get(tid);
    media.push({ url: previewPath(tid), alt: t ? `${t.name} preview` : seed.name, kind: 'image' });
  }
  for (const tid of seed.templateIds) {
    const t = templates.get(tid);
    if (!t || t.artboards.length < 2) continue;
    for (const ab of t.artboards) media.push({ url: previewPath(tid, ab.id), alt: `${t.name}, ${ab.label}`, kind: 'image' });
  }
  return media;
}

export async function seedCatalog(sql: Sql, catalog: Catalog, opts: SeedOptions = {}): Promise<SeedSummary> {
  const log = opts.log ?? (() => {});
  const force = !!opts.force;
  const summary: SeedSummary = {
    categories: { inserted: 0, updated: 0 },
    templates: { inserted: 0, updated: 0, skipped: 0 },
    products: { inserted: 0, updated: 0, skipped: 0 },
    productTemplates: 0,
    bundleItems: 0,
    promoCodes: { inserted: 0, updated: 0 },
  };

  // Validate everything before writing anything.
  const templates = new Map<string, Template>();
  for (const raw of catalog.templates) {
    const t = parseTemplate(raw);
    if (templates.has(t.id)) throw new Error(`duplicate template id in catalog: ${t.id}`);
    templates.set(t.id, t);
  }
  const productSlugs = new Set<string>();
  const categorySlugs = new Set<string>(CATEGORIES.map((c) => c.slug));
  for (const p of catalog.products) {
    if (productSlugs.has(p.slug)) throw new Error(`duplicate product slug in catalog: ${p.slug}`);
    productSlugs.add(p.slug);
    if (!categorySlugs.has(p.category)) throw new Error(`product ${p.slug}: unknown category ${p.category}`);
    if (p.priceCents < 0 || !Number.isInteger(p.priceCents)) throw new Error(`product ${p.slug}: invalid price ${p.priceCents}`);
  }

  await sql.begin(async (tx) => {
    // ---- categories
    for (const [i, c] of CATEGORIES.entries()) {
      const [row] = await tx<{ inserted: boolean }[]>`
        insert into categories (slug, name, tagline, sort, seo_title, seo_description)
        values (${c.slug}, ${c.name}, ${c.tagline}, ${i * 10}, ${c.seoTitle}, ${c.seoDescription})
        on conflict (slug) do update set
          name = excluded.name, tagline = excluded.tagline, sort = excluded.sort,
          seo_title = excluded.seo_title, seo_description = excluded.seo_description
          where ${force}
        returning (xmax = 0) as inserted`;
      if (row?.inserted) summary.categories.inserted++;
      else if (row) summary.categories.updated++;
    }

    // ---- templates (+ immutable version snapshots)
    for (const [i, t] of [...templates.values()].entries()) {
      const [row] = await tx<{ inserted: boolean }[]>`
        insert into templates (id, version, kind, style, name, tier, status, definition, preview_url, sort, published_at)
        values (${t.id}, ${t.version}, ${t.kind}, ${t.style}, ${t.name}, ${t.license.tier}, 'published', ${tx.json(t as never)},
          ${previewPath(t.id)}, ${i}, now())
        on conflict (id) do update set
          version = excluded.version, kind = excluded.kind, style = excluded.style, name = excluded.name, tier = excluded.tier,
          definition = excluded.definition, preview_url = excluded.preview_url, sort = excluded.sort,
          status = case when ${force} then 'published' else templates.status end,
          published_at = coalesce(templates.published_at, excluded.published_at)
          where templates.version <= excluded.version
        returning (xmax = 0) as inserted`;
      if (!row) {
        summary.templates.skipped++;
        log(`template ${t.id}: DB has a newer version — kept`);
        continue;
      }
      if (row.inserted) summary.templates.inserted++;
      else summary.templates.updated++;
      await tx`
        insert into template_versions (template_id, version, definition)
        values (${t.id}, ${t.version}, ${tx.json(t as never)})
        on conflict (template_id, version) do update set definition = excluded.definition`;
    }

    // ---- products
    const catIds = new Map((await tx<{ id: string; slug: string }[]>`select id, slug from categories`).map((r) => [r.slug, r.id]));
    const knownTemplateIds = new Set((await tx<{ id: string }[]>`select id from templates`).map((r) => r.id));
    for (const [i, p] of catalog.products.entries()) {
      for (const tid of p.templateIds) if (!knownTemplateIds.has(tid)) throw new Error(`product ${p.slug}: unknown template ${tid}`);
      const media = defaultMedia(p, templates);
      const [row] = await tx<{ id: string; inserted: boolean }[]>`
        insert into products (slug, name, tagline, description, category_id, kind, style, price_cents, compare_at_cents, status, featured, sort,
          platforms, included, media, tool, install_guide, seo_title, seo_description, published_at)
        values (${p.slug}, ${p.name}, ${p.tagline}, ${p.description}, ${catIds.get(p.category) ?? null}, ${p.kind}, ${p.style ?? null},
          ${p.priceCents}, ${p.compareAtCents ?? null}, 'published', ${p.featured ?? false}, ${p.sort ?? i * 10},
          ${p.platforms}, ${p.included}, ${tx.json(media as never)}, ${p.tool ?? null}, ${p.installGuide ?? null},
          ${p.seoTitle ?? null}, ${p.seoDescription ?? null}, now())
        on conflict (slug) do update set
          name = excluded.name, tagline = excluded.tagline, description = excluded.description, category_id = excluded.category_id,
          kind = excluded.kind, style = excluded.style, price_cents = excluded.price_cents, compare_at_cents = excluded.compare_at_cents,
          status = excluded.status, featured = excluded.featured, sort = excluded.sort, platforms = excluded.platforms,
          included = excluded.included, media = excluded.media, tool = excluded.tool, install_guide = excluded.install_guide,
          seo_title = excluded.seo_title, seo_description = excluded.seo_description,
          published_at = coalesce(products.published_at, excluded.published_at)
          where ${force}
        returning id, (xmax = 0) as inserted`;
      let productId = row?.id;
      if (!row) {
        summary.products.skipped++;
        [{ id: productId }] = await tx<{ id: string }[]>`select id from products where slug = ${p.slug}`;
      } else if (row.inserted) summary.products.inserted++;
      else summary.products.updated++;
      for (const tid of p.templateIds) {
        const r = await tx`insert into product_templates (product_id, template_id) values (${productId!}, ${tid}) on conflict do nothing returning 1`;
        summary.productTemplates += r.length;
      }
    }

    // ---- bundle items (after every product exists; may reference admin-created products by slug too)
    const bundles = catalog.products.filter((p) => p.bundleOf?.length);
    if (bundles.length) {
      const allSlugs = [...new Set(bundles.flatMap((b) => [b.slug, ...b.bundleOf!]))];
      const ids = new Map((await tx<{ id: string; slug: string }[]>`select id, slug from products where slug in ${tx(allSlugs)}`).map((r) => [r.slug, r.id]));
      for (const b of bundles) {
        for (const child of b.bundleOf!) {
          const childId = ids.get(child);
          if (!childId) throw new Error(`bundle ${b.slug}: unknown product ${child}`);
          if (child === b.slug) throw new Error(`bundle ${b.slug} cannot include itself`);
          const r = await tx`insert into bundle_items (bundle_id, product_id) values (${ids.get(b.slug)!}, ${childId}) on conflict do nothing returning 1`;
          summary.bundleItems += r.length;
        }
      }
    }

    // ---- demo promo codes
    for (const promo of DEMO_PROMOS) {
      const [row] = await tx<{ inserted: boolean }[]>`
        insert into promo_codes (code, description, kind, amount, min_subtotal_cents, max_redemptions, per_user_limit, active)
        values (${promo.code}, ${promo.description}, ${promo.kind}, ${promo.amount}, ${promo.min_subtotal_cents}, ${promo.max_redemptions}, ${promo.per_user_limit}, true)
        on conflict (code) do update set
          description = excluded.description, kind = excluded.kind, amount = excluded.amount,
          min_subtotal_cents = excluded.min_subtotal_cents, per_user_limit = excluded.per_user_limit
          where ${force}
        returning (xmax = 0) as inserted`;
      if (row?.inserted) summary.promoCodes.inserted++;
      else if (row) summary.promoCodes.updated++;
    }
  });

  return summary;
}
