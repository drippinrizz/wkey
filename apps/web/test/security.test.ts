/** Regression tests for the 2026-11-28 security review fixes. */
import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { safeNextPath } from '@/lib/site';
import { clientIp } from '@/server/http';
import { getTemplate, upsertTemplate } from '@/server/templates';
import { createCheckout } from '@/server/commerce/checkout';
import { fulfillOrder, refundOrder } from '@/server/commerce/fulfill';
import { entitledProductIds } from '@/server/entitlements';
import type { PaymentsAdapter } from '@/server/commerce/payments';
import { makeProduct, makePromo, makeTemplate, makeUser, rand, templateFixture } from './commerce-fixtures';

const fakePayments: PaymentsAdapter = { provider: 'dev', async createSession(i) { return { url: `/checkout/dev?order=${i.orderId}`, sessionId: null }; } };

afterAll(async () => {
  await sql.end();
});

describe('open redirect guard', () => {
  it.each([
    ['/library', '/library'],
    ['/studio/new?template=x', '/studio/new?template=x'],
    ['//evil.com', '/account'],
    ['/\\evil.com', '/account'],
    ['/%5Cevil.com', '/%5Cevil.com'],
    ['/\tevil.com', '/account'],
    ['https://evil.com', '/account'],
    ['javascript:alert(1)', '/account'],
    [undefined, '/account'],
  ])('%s → %s', (input, out) => {
    expect(safeNextPath(input as string | undefined)).toBe(out);
  });
});

describe('client IP', () => {
  it('ignores spoofable left-most X-Forwarded-For entries', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.9' } });
    expect(clientIp(req)).toBe('10.0.0.9');
    const vercel = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4', 'x-vercel-forwarded-for': '8.8.8.8' } });
    expect(clientIp(vercel)).toBe('8.8.8.8');
  });
});

describe('template versions', () => {
  it('never serves a pending draft version newer than the live one', async () => {
    const id = `sec-${rand()}`;
    await upsertTemplate(templateFixture(id, 'free'));
    // a pending admin draft is stored as a higher version in template_versions only
    const draft = { ...templateFixture(id, 'free'), version: 2, name: 'SECRET DRAFT' };
    await sql`insert into template_versions (template_id, version, definition) values (${id}, 2, ${sql.json(draft as never)})`;
    expect((await getTemplate(id, 2))?.name).not.toBe('SECRET DRAFT');
    expect((await getTemplate(id, 2))?.version).toBe(1);
    expect((await getTemplate(id, 2, { includePending: true }))?.name).toBe('SECRET DRAFT');
  });
});

describe('commerce abuse', () => {
  it('one open checkout per user: earlier pending orders are superseded (promo can’t be paid twice)', async () => {
    const user = await makeUser();
    const tpl = await makeTemplate('premium');
    const p = await makeProduct({ priceCents: 1000, templateIds: [tpl] });
    const code = await makePromo({ per_user_limit: 1 });
    const a = await createCheckout({ user, items: [p.slug], promoCode: code }, { payments: fakePayments });
    const b = await createCheckout({ user, items: [p.slug], promoCode: code }, { payments: fakePayments });
    const [ra] = await sql<{ status: string }[]>`select status from orders where id = ${a.orderId}`;
    expect(ra.status).toBe('expired');
    await fulfillOrder(b.orderId, { provider: 'dev' });
    // after one paid use, the per-user limit blocks the next checkout
    const p2 = await makeProduct({ priceCents: 1000 });
    await expect(createCheckout({ user, items: [p2.slug], promoCode: code }, { payments: fakePayments })).rejects.toMatchObject({ status: 400 });
  });

  it('refunding one of two paid orders for the same product keeps access', async () => {
    const user = await makeUser();
    const p = await makeProduct({ priceCents: 900 });
    const mk = async () => {
      const [o] = await sql<{ id: string }[]>`insert into orders (user_id, status, provider, total_cents, subtotal_cents) values (${user.id}, 'pending', 'dev', 900, 900) returning id`;
      await sql`insert into order_items (order_id, product_id, name, unit_price_cents, total_cents) values (${o.id}, ${p.id}, 'x', 900, 900)`;
      await fulfillOrder(o.id, { provider: 'dev' });
      return o.id;
    };
    const first = await mk();
    await mk();
    await refundOrder(first);
    expect((await entitledProductIds(user.id)).has(p.id)).toBe(true);
  });

  it('max_redemptions is never exceeded at fulfilment', async () => {
    const user = await makeUser();
    const p = await makeProduct({ priceCents: 1000 });
    const code = await makePromo({ max_redemptions: 1, redemptions: 1, per_user_limit: 5 });
    const [promo] = await sql<{ id: string }[]>`select id from promo_codes where code = ${code}`;
    const [o] = await sql<{ id: string }[]>`insert into orders (user_id, status, provider, total_cents, subtotal_cents, promo_code_id) values (${user.id}, 'pending', 'dev', 800, 1000, ${promo.id}) returning id`;
    await sql`insert into order_items (order_id, product_id, name, unit_price_cents, total_cents) values (${o.id}, ${p.id}, 'x', 1000, 800)`;
    await fulfillOrder(o.id, { provider: 'dev' });
    const [after] = await sql<{ redemptions: number }[]>`select redemptions from promo_codes where id = ${promo.id}`;
    expect(after.redemptions).toBe(1);
  });
});
