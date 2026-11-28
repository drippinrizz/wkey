/**
 * Upserts the studio fixture templates + a published premium product that unlocks the closing card.
 * Used by studio tests (pass the app's `sql`) and runnable for local dev:
 *   npx tsx apps/web/test/fixtures/seed-studio.ts
 */
import postgres from 'postgres';
import { parseTemplate } from '@wkey/templates';
import { STUDIO_FIXTURES, PREMIUM_FIXTURE_PRODUCT } from './studio-templates';

type Sql = postgres.Sql;

export async function seedStudioFixtures(sql: Sql): Promise<{ productId: string }> {
  let sort = 900;
  for (const input of STUDIO_FIXTURES) {
    const tpl = parseTemplate(input);
    await sql`
      insert into templates (id, version, kind, style, name, tier, status, definition, sort, published_at)
      values (${tpl.id}, ${tpl.version}, ${tpl.kind}, ${tpl.style}, ${tpl.name}, ${tpl.license.tier}, 'published', ${sql.json(tpl as never)}, ${sort++}, now())
      on conflict (id) do update set version = excluded.version, kind = excluded.kind, style = excluded.style, name = excluded.name,
        tier = excluded.tier, status = 'published', definition = excluded.definition`;
    await sql`
      insert into template_versions (template_id, version, definition) values (${tpl.id}, ${tpl.version}, ${sql.json(tpl as never)})
      on conflict (template_id, version) do update set definition = excluded.definition`;
  }
  const p = PREMIUM_FIXTURE_PRODUCT;
  const [row] = await sql<{ id: string }[]>`
    insert into products (slug, name, tagline, kind, price_cents, status, published_at, tool)
    values (${p.slug}, ${p.name}, 'Animated end cards in 16:9, 9:16 and 1:1', 'template', ${p.priceCents}, 'published', now(), 'closing-cards')
    on conflict (slug) do update set name = excluded.name, price_cents = excluded.price_cents, status = 'published'
    returning id`;
  for (const t of p.templateIds) {
    await sql`insert into product_templates (product_id, template_id) values (${row.id}, ${t}) on conflict do nothing`;
  }
  return { productId: row.id };
}

// CLI entry (tsx)
if (process.argv[1]?.endsWith('seed-studio.ts')) {
  void (async () => {
    const { loadEnv } = await import('../../../../scripts/env.mjs' as string);
    loadEnv();
    const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
    const out = await seedStudioFixtures(sql);
    console.log('seeded studio fixtures', out);
    await sql.end();
  })();
}
