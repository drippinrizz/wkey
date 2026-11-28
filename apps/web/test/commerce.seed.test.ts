import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import type { Catalog } from '@wkey/templates';
import { seedCatalog } from '../../../scripts/seed-lib';
import { rand, templateFixture } from './commerce-fixtures';

afterAll(async () => {
  await sql.end();
});

function fixtureCatalog(s: string): Catalog {
  const tA = templateFixture(`seed-${s}-a`, 'premium', 3) as Catalog['templates'][number];
  const tB = templateFixture(`seed-${s}-b`, 'free') as Catalog['templates'][number];
  return {
    templates: [tA, tB],
    products: [
      { slug: `seed-${s}-pack`, name: 'Pack A', tagline: 'Three screens', description: 'Desc', category: 'stream-essentials', kind: 'template_pack', style: 'tactical', priceCents: 1900, templateIds: [tA.id], platforms: ['twitch'], included: ['3 screens'], tool: 'stream-screens' },
      { slug: `seed-${s}-free`, name: 'Free B', tagline: 'Free one', description: 'Desc', category: 'content-creation', kind: 'template', priceCents: 0, templateIds: [tB.id], platforms: [], included: [], media: [{ url: '/custom.webp', alt: 'custom', kind: 'image' }] },
      { slug: `seed-${s}-bundle`, name: 'Bundle', tagline: 'Everything', description: 'Desc', category: 'creator-branding', kind: 'bundle', priceCents: 1500, templateIds: [], bundleOf: [`seed-${s}-pack`, `seed-${s}-free`], platforms: [], included: [] },
    ],
  };
}

describe('seedCatalog', () => {
  it('upserts categories, templates, products, bundles and promos idempotently without clobbering admin edits', async () => {
    const s = rand();
    const catalog = fixtureCatalog(s);
    const first = await seedCatalog(sql, catalog);
    expect(first.templates.inserted).toBe(2);
    expect(first.products.inserted).toBe(3);
    expect(first.productTemplates).toBe(2);
    expect(first.bundleItems).toBe(2);

    const [pack] = await sql`select id, price_cents, status, media, tool, category_id from products where slug = ${`seed-${s}-pack`}`;
    expect(pack).toMatchObject({ price_cents: 1900, status: 'published', tool: 'stream-screens' });
    expect(pack.category_id).not.toBeNull();
    // default media: main preview + one per artboard for multi-artboard templates
    expect(pack.media.map((m: { url: string }) => m.url)).toEqual([
      `/previews/seed-${s}-a.webp`,
      `/previews/seed-${s}-a--ab1.webp`,
      `/previews/seed-${s}-a--ab2.webp`,
      `/previews/seed-${s}-a--ab3.webp`,
    ]);
    const [free] = await sql`select media from products where slug = ${`seed-${s}-free`}`;
    expect(free.media).toEqual([{ url: '/custom.webp', alt: 'custom', kind: 'image' }]);
    const [tpl] = await sql`select tier, status, preview_url from templates where id = ${`seed-${s}-b`}`;
    expect(tpl).toEqual({ tier: 'free', status: 'published', preview_url: `/previews/seed-${s}-b.webp` });
    expect((await sql`select 1 from template_versions where template_id = ${`seed-${s}-a`} and version = 1`).length).toBe(1);
    const bundleItems = await sql`select p.slug from bundle_items bi join products b on b.id = bi.bundle_id join products p on p.id = bi.product_id where b.slug = ${`seed-${s}-bundle`} order by p.slug`;
    expect(bundleItems.map((r) => r.slug)).toEqual([`seed-${s}-free`, `seed-${s}-pack`]);
    const promos = await sql`select code::text, kind, amount, min_subtotal_cents, active from promo_codes where code in ('LAUNCH20', 'CREATOR5') order by code`;
    expect(promos).toEqual([
      { code: 'CREATOR5', kind: 'fixed', amount: 500, min_subtotal_cents: 1500, active: true },
      { code: 'LAUNCH20', kind: 'percent', amount: 20, min_subtotal_cents: 0, active: true },
    ]);

    // admin edits + an admin-created product + a newer admin-published template version
    await sql`update products set price_cents = 2900 where id = ${pack.id}`;
    const [adminProduct] = await sql`insert into products (slug, name, kind, price_cents, status) values (${`admin-${s}`}, 'Admin made', 'template', 100, 'published') returning id`;
    await sql`update templates set version = 7, status = 'archived' where id = ${`seed-${s}-b`}`;

    const second = await seedCatalog(sql, catalog);
    expect(second.products).toEqual({ inserted: 0, updated: 0, skipped: 3 });
    expect(second.productTemplates).toBe(0);
    expect(second.bundleItems).toBe(0);
    expect(second.templates).toEqual({ inserted: 0, updated: 1, skipped: 1 });
    expect((await sql`select price_cents from products where id = ${pack.id}`)[0].price_cents).toBe(2900);
    expect((await sql`select 1 from products where id = ${adminProduct.id}`).length).toBe(1);
    expect((await sql`select version, status from templates where id = ${`seed-${s}-b`}`)[0]).toEqual({ version: 7, status: 'archived' });
    expect((await sql`select count(*)::int as n from product_templates pt join products p on p.id = pt.product_id where p.slug like ${`seed-${s}-%`}`)[0].n).toBe(2);

    // --force overwrites seeded rows from code (still never deletes)
    const forced = await seedCatalog(sql, catalog, { force: true });
    expect(forced.products.updated).toBe(3);
    expect((await sql`select price_cents from products where id = ${pack.id}`)[0].price_cents).toBe(1900);
    expect((await sql`select 1 from products where id = ${adminProduct.id}`).length).toBe(1);
  });

  it('validates the catalog before writing anything', async () => {
    const s = rand();
    const bad = fixtureCatalog(s);
    bad.products[2].bundleOf = ['does-not-exist'];
    await expect(seedCatalog(sql, bad)).rejects.toThrow(/unknown product does-not-exist/);
    // transaction rolled back: nothing from this catalog persisted
    expect((await sql`select 1 from products where slug like ${`seed-${s}-%`}`).length).toBe(0);

    const badTpl = fixtureCatalog(rand());
    badTpl.products[0].templateIds = ['nope-template'];
    await expect(seedCatalog(sql, badTpl)).rejects.toThrow(/unknown template/);
    const badCat = fixtureCatalog(rand());
    (badCat.products[0] as { category: string }).category = 'nope';
    await expect(seedCatalog(sql, badCat)).rejects.toThrow(/unknown category/);
    const invalidTemplate = fixtureCatalog(rand());
    (invalidTemplate.templates[0] as { kind: string }).kind = 'not-a-kind';
    await expect(seedCatalog(sql, invalidTemplate)).rejects.toThrow();
  });
});
