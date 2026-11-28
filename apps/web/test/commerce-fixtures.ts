/** Shared DB fixtures for commerce tests. Every fixture uses a random suffix so tests are repeatable on one DB. */
import { sql } from '@/server/db';
import type { TemplateInput } from '@wkey/templates';

export const rand = () => Math.random().toString(36).slice(2, 10);

export async function makeUser(prefix = 'buyer') {
  const email = `${prefix}-${rand()}@test.dev`;
  const [u] = await sql<{ id: string }[]>`insert into auth.users (email) values (${email}) returning id`;
  await sql`insert into profiles (id, email) values (${u.id}, ${email}) on conflict (id) do nothing`;
  return { id: u.id, email };
}

export function templateFixture(id: string, tier: 'free' | 'premium' = 'premium', artboards = 1): TemplateInput {
  return {
    schemaVersion: 1,
    id,
    version: 1,
    kind: 'thumbnail',
    name: `Fixture ${id}`,
    style: 'tactical',
    artboards: Array.from({ length: artboards }, (_, i) => ({ id: `ab${i + 1}`, label: `Artboard ${i + 1}`, width: 1280, height: 720, aspect: '16:9', layers: [] })),
    license: { tier },
  };
}

export async function makeTemplate(tier: 'free' | 'premium' = 'premium') {
  const id = `tpl-${rand()}`;
  const def = templateFixture(id, tier);
  await sql`insert into templates (id, version, kind, style, name, tier, status, definition)
    values (${id}, 1, 'thumbnail', 'tactical', ${def.name}, ${tier}, 'published', ${sql.json(def as never)})`;
  return id;
}

export async function makeProduct(opts: { priceCents: number; kind?: string; templateIds?: string[]; bundleOf?: string[]; status?: string; name?: string; media?: unknown[] }) {
  const slug = `p-${rand()}`;
  const [p] = await sql<{ id: string }[]>`
    insert into products (slug, name, tagline, kind, price_cents, status, media)
    values (${slug}, ${opts.name ?? `Product ${slug}`}, 'Fixture product', ${opts.kind ?? 'template'}, ${opts.priceCents}, ${opts.status ?? 'published'},
      ${sql.json((opts.media ?? []) as never)})
    returning id`;
  for (const t of opts.templateIds ?? []) await sql`insert into product_templates (product_id, template_id) values (${p.id}, ${t})`;
  for (const child of opts.bundleOf ?? []) await sql`insert into bundle_items (bundle_id, product_id) values (${p.id}, ${child})`;
  return { id: p.id, slug };
}

export async function makePromo(opts: Partial<{ kind: 'percent' | 'fixed'; amount: number; min_subtotal_cents: number; max_redemptions: number | null; redemptions: number; per_user_limit: number; product_ids: string[] | null; starts_at: Date | null; ends_at: Date | null; active: boolean }> = {}) {
  const code = `T${rand().toUpperCase()}`;
  await sql`
    insert into promo_codes (code, kind, amount, min_subtotal_cents, max_redemptions, redemptions, per_user_limit, product_ids, starts_at, ends_at, active)
    values (${code}, ${opts.kind ?? 'percent'}, ${opts.amount ?? 20}, ${opts.min_subtotal_cents ?? 0}, ${opts.max_redemptions ?? null}, ${opts.redemptions ?? 0},
      ${opts.per_user_limit ?? 1}, ${opts.product_ids ?? null}, ${opts.starts_at ?? null}, ${opts.ends_at ?? null}, ${opts.active ?? true})`;
  return code;
}

export async function grant(userId: string, productId: string) {
  await sql`insert into entitlements (user_id, product_id, source) values (${userId}, ${productId}, 'grant') on conflict do nothing`;
}
