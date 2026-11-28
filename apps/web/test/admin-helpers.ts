/** Shared fixtures for admin tests: unique, self-cleaning rows (tests never truncate). */
import crypto from 'node:crypto';
import { sql } from '@/server/db';

export const tag = () => crypto.randomBytes(4).toString('hex');

export async function makeUser(email = `admin-test-${tag()}@test.dev`): Promise<{ id: string; email: string }> {
  const [u] = await sql<{ id: string }[]>`insert into auth.users (email) values (${email}) returning id`;
  await sql`insert into profiles (id, email) values (${u.id}, ${email}) on conflict (id) do nothing`;
  return { id: u.id, email };
}

export async function makeProduct(p: { slug?: string; priceCents?: number; kind?: string; status?: string } = {}): Promise<{ id: string; slug: string }> {
  const slug = p.slug ?? `admin-test-${tag()}`;
  const [r] = await sql<{ id: string }[]>`
    insert into products (slug, name, kind, price_cents, status)
    values (${slug}, ${'Test ' + slug}, ${p.kind ?? 'template_pack'}, ${p.priceCents ?? 1000}, ${p.status ?? 'published'}) returning id`;
  return { id: r.id, slug };
}

export async function cleanup(opts: { users?: string[]; products?: string[]; templates?: string[]; promos?: string[] }) {
  if (opts.templates?.length) await sql`delete from templates where id in ${sql(opts.templates)}`;
  if (opts.users?.length) {
    await sql`delete from analytics_events where user_id in ${sql(opts.users)}`;
    await sql`delete from order_items where order_id in (select id from orders where user_id in ${sql(opts.users)})`;
    await sql`delete from orders where user_id in ${sql(opts.users)}`;
    await sql`delete from auth.users where id in ${sql(opts.users)}`;
  }
  if (opts.promos?.length) await sql`delete from promo_codes where id in ${sql(opts.promos)}`;
  if (opts.products?.length) {
    await sql`delete from order_items where product_id in ${sql(opts.products)}`;
    await sql`delete from products where id in ${sql(opts.products)}`;
  }
}

/** Minimal valid template definition. */
export function tplDef(id: string, over: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    id,
    version: 1,
    kind: 'thumbnail',
    name: 'Admin test template',
    style: 'minimalist',
    fields: [
      { key: 'headline', label: 'Headline', type: 'text', default: 'HELLO' },
      { key: 'show', label: 'Show', type: 'toggle', default: true },
    ],
    artboards: [
      {
        id: 'yt',
        label: 'YT',
        width: 1280,
        height: 720,
        aspect: '16:9',
        background: '#000000',
        layers: [{ id: 'h', type: 'text', text: '{{headline}}', fontFamily: 'Anton', fontSize: 100, fill: '#FFFFFF', x: 0, y: 0, width: 1280, height: 300, visibleWhen: 'show' }],
      },
    ],
    fonts: ['Anton'],
    license: { tier: 'premium' },
    ...over,
  };
}
