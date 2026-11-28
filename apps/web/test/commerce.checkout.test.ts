import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { HttpError } from '@/server/http';
import { createCheckout } from '@/server/commerce/checkout';
import { fulfillOrder, refundOrder } from '@/server/commerce/fulfill';
import { claimFreeProduct } from '@/server/commerce/claim';
import { buildStripeSessionParams, type PaymentsAdapter, type CheckoutSessionInput } from '@/server/commerce/payments';
import { getOrderForUser, listOrdersForUser } from '@/server/commerce/orders';
import { productFileDownloadUrl, getLibrary } from '@/server/commerce/library';
import { entitledProductIds, entitledTemplateIds } from '@/server/entitlements';
import { makeProduct, makePromo, makeTemplate, makeUser, rand } from './commerce-fixtures';

afterAll(async () => {
  await sql.end();
});

function fakePayments() {
  const calls: CheckoutSessionInput[] = [];
  const adapter: PaymentsAdapter = {
    provider: 'stripe',
    async createSession(input) {
      calls.push(input);
      return { url: `https://checkout.stripe.test/${input.orderId}`, sessionId: `cs_test_${rand()}` };
    },
  };
  return { adapter, calls };
}

describe('createCheckout', () => {
  it('creates a pending order with snapshot items and hands off to payments', async () => {
    const user = await makeUser();
    const a = await makeProduct({ priceCents: 2500, name: 'Neon Pack', media: [{ url: '/previews/x.webp', alt: 'x', kind: 'image' }] });
    const b = await makeProduct({ priceCents: 1500 });
    const code = await makePromo({ kind: 'fixed', amount: 1000 });
    const { adapter, calls } = fakePayments();
    const res = await createCheckout({ user, items: [a.slug, b.slug], promoCode: code, attribution: { utm_source: 'twitter', utm_campaign: '' } }, { payments: adapter });
    expect(res.kind).toBe('redirect');

    const [order] = await sql`select * from orders where id = ${res.orderId}`;
    expect(order).toMatchObject({ user_id: user.id, status: 'pending', provider: 'stripe', subtotal_cents: 4000, discount_cents: 1000, total_cents: 3000 });
    expect(order.attribution).toEqual({ utm_source: 'twitter' });
    expect(order.stripe_checkout_session_id).toMatch(/^cs_test_/);
    const items = await sql`select name, unit_price_cents, discount_cents, total_cents from order_items where order_id = ${res.orderId} order by unit_price_cents desc`;
    expect(items).toEqual([
      { name: 'Neon Pack', unit_price_cents: 2500, discount_cents: 625, total_cents: 1875 },
      { name: `Product ${b.slug}`, unit_price_cents: 1500, discount_cents: 375, total_cents: 1125 },
    ]);
    expect(calls[0].lines.map((l) => l.amountCents)).toEqual([1875, 1125]);
    expect(calls[0].totalCents).toBe(3000);
    // nothing granted until paid
    expect((await entitledProductIds(user.id)).has(a.id)).toBe(false);
    const [{ n }] = await sql`select count(*)::int as n from analytics_events where name = 'begin_checkout' and props->>'orderId' = ${res.orderId}`;
    expect(n).toBe(1);
  });

  it('fulfils zero-total carts immediately', async () => {
    const user = await makeUser();
    const tpl = await makeTemplate('premium');
    const free = await makeProduct({ priceCents: 0, templateIds: [tpl] });
    const res = await createCheckout({ user, items: [free.slug] }, { payments: fakePayments().adapter });
    expect(res.kind).toBe('fulfilled');
    const [order] = await sql`select status, provider, fulfilled_at from orders where id = ${res.orderId}`;
    expect(order).toMatchObject({ status: 'fulfilled', provider: 'free' });
    expect((await entitledTemplateIds(user.id)).has(tpl)).toBe(true);
  });

  it('refuses invalid carts with clear errors', async () => {
    const user = await makeUser();
    const a = await makeProduct({ priceCents: 1000 });
    const draft = await makeProduct({ priceCents: 1000, status: 'draft' });
    const err = (p: Promise<unknown>) => p.then(() => null, (e) => e as HttpError);
    expect((await err(createCheckout({ user, items: [a.slug, draft.slug] })))?.code).toBe('unavailable');
    expect((await err(createCheckout({ user, items: [a.slug], promoCode: 'NOPE-NOPE' })))?.code).toBe('promo_invalid');
    const cheap = await makeProduct({ priceCents: 30 });
    expect((await err(createCheckout({ user, items: [cheap.slug] })))?.status).toBe(400);
    await sql`insert into entitlements (user_id, product_id, source) values (${user.id}, ${a.id}, 'grant')`;
    expect((await err(createCheckout({ user, items: [a.slug] })))?.code).toBe('already_owned');
  });

  it('marks the order failed when the payment provider errors', async () => {
    const user = await makeUser();
    const a = await makeProduct({ priceCents: 1000 });
    const before = await sql`select count(*)::int as n from orders where user_id = ${user.id}`;
    const broken: PaymentsAdapter = { provider: 'stripe', createSession: async () => { throw new Error('stripe down'); } };
    await expect(createCheckout({ user, items: [a.slug] }, { payments: broken })).rejects.toMatchObject({ status: 502 });
    const rows = await sql`select status from orders where user_id = ${user.id}`;
    expect(rows.length).toBe(before[0].n + 1);
    expect(rows[0].status).toBe('failed');
  });

  it('dev adapter redirects to the test payment page', async () => {
    const user = await makeUser();
    const a = await makeProduct({ priceCents: 1000 });
    const res = await createCheckout({ user, items: [a.slug] });
    expect(res).toMatchObject({ kind: 'redirect', url: `/checkout/dev?order=${res.orderId}` });
    const [o] = await sql`select provider from orders where id = ${res.orderId}`;
    expect(o.provider).toBe('dev');
  });
});

describe('buildStripeSessionParams', () => {
  it('builds a payment session with discounted per-line amounts and safe images', () => {
    const p = buildStripeSessionParams(
      {
        orderId: 'ord-1',
        userId: 'usr-1',
        email: 'a@b.co',
        currency: 'usd',
        totalCents: 2000,
        lines: [
          { name: 'A', description: 'Tag', imageUrl: '/previews/a.webp', amountCents: 1500 },
          { name: 'B', description: '', imageUrl: 'http://insecure.example/b.png', amountCents: 500 },
          { name: 'Free', description: '', imageUrl: null, amountCents: 0 },
        ],
      },
      'https://wkey.club',
      1_000_000,
    );
    expect(p).toMatchObject({
      mode: 'payment',
      client_reference_id: 'usr-1',
      customer_email: 'a@b.co',
      metadata: { order_id: 'ord-1' },
      success_url: 'https://wkey.club/checkout/success?order=ord-1',
      cancel_url: 'https://wkey.club/cart?canceled=1',
    });
    expect(p.expires_at! - 1_000_000).toBeGreaterThanOrEqual(30 * 60);
    expect(p.line_items).toHaveLength(2);
    expect(p.line_items![0].price_data).toMatchObject({ currency: 'usd', unit_amount: 1500, product_data: { name: 'A', description: 'Tag', images: ['https://wkey.club/previews/a.webp'] } });
    expect(p.line_items![1].price_data!.product_data).toEqual({ name: 'B' });
    // relative images are dropped when the site itself is not https (local dev)
    const local = buildStripeSessionParams({ orderId: 'o', userId: 'u', email: null, currency: 'usd', totalCents: 100, lines: [{ name: 'A', description: '', imageUrl: '/x.png', amountCents: 100 }] }, 'http://localhost:3102');
    expect(local.line_items![0].price_data!.product_data!.images).toBeUndefined();
    expect(local.customer_email).toBeUndefined();
  });
});

describe('fulfillOrder', () => {
  it('is idempotent and grants bundles (expanded via entitledTemplateIds)', async () => {
    const user = await makeUser();
    const t1 = await makeTemplate();
    const t2 = await makeTemplate();
    const t3 = await makeTemplate();
    const p1 = await makeProduct({ priceCents: 1000, templateIds: [t1] });
    const p2 = await makeProduct({ priceCents: 1000, templateIds: [t2] });
    const bundle = await makeProduct({ priceCents: 1500, kind: 'bundle', templateIds: [t3], bundleOf: [p1.id, p2.id] });
    const code = await makePromo({ kind: 'percent', amount: 10, per_user_limit: 5 });
    const res = await createCheckout({ user, items: [bundle.slug], promoCode: code }, { payments: fakePayments().adapter });

    const results = await Promise.all([fulfillOrder(res.orderId, { provider: 'stripe', paymentIntentId: 'pi_1' }), fulfillOrder(res.orderId, { provider: 'stripe' })]);
    expect(results.filter((r) => r.fulfilled)).toHaveLength(1);
    const again = await fulfillOrder(res.orderId, { provider: 'stripe' });
    expect(again).toMatchObject({ fulfilled: false, status: 'fulfilled' });

    const ents = await sql`select product_id, source, order_id from entitlements where user_id = ${user.id}`;
    expect(ents).toEqual([{ product_id: bundle.id, source: 'purchase', order_id: res.orderId }]);
    const tpls = await entitledTemplateIds(user.id);
    expect([t1, t2, t3].every((t) => tpls.has(t))).toBe(true);
    const [order] = await sql`select status, paid_at, fulfilled_at, stripe_payment_intent_id from orders where id = ${res.orderId}`;
    expect(order.status).toBe('fulfilled');
    expect(order.paid_at).toBeInstanceOf(Date);
    expect(order.stripe_payment_intent_id).toBe('pi_1');
    const [{ redemptions }] = await sql`select redemptions from promo_codes where code = ${code}`;
    expect(redemptions).toBe(1);
    const [{ n }] = await sql`select count(*)::int as n from analytics_events where name = 'purchase' and props->>'orderId' = ${res.orderId}`;
    expect(n).toBe(1);

    // owner-scoped reads
    expect((await getOrderForUser(res.orderId, user.id))?.status).toBe('fulfilled');
    const stranger = await makeUser('stranger');
    expect(await getOrderForUser(res.orderId, stranger.id)).toBeNull();
    expect((await listOrdersForUser(user.id))[0].items[0].slug).toBe(bundle.slug);

    // library lists the bundle and its items
    const lib = await getLibrary(user.id);
    expect(lib.items.map((i) => i.product.id).sort()).toEqual([bundle.id, p1.id, p2.id].sort());
    expect(lib.items.find((i) => i.product.id === p1.id)?.viaBundle?.slug).toBe(bundle.slug);
    expect(lib.templates.map((t) => t.id).sort()).toEqual([t1, t2, t3].sort());

    // refund revokes, re-fulfil is refused
    expect(await refundOrder(res.orderId)).toEqual({ revoked: 1, changed: true });
    expect(await refundOrder(res.orderId)).toEqual({ revoked: 0, changed: false });
    expect((await entitledTemplateIds(user.id)).has(t1)).toBe(false);
    await expect(fulfillOrder(res.orderId, { provider: 'stripe' })).rejects.toMatchObject({ code: 'order_refunded' });
  });

  it('re-grants a previously revoked entitlement on a new purchase', async () => {
    const user = await makeUser();
    const p = await makeProduct({ priceCents: 1000 });
    const first = await createCheckout({ user, items: [p.slug] }, { payments: fakePayments().adapter });
    await fulfillOrder(first.orderId, { provider: 'stripe' });
    await refundOrder(first.orderId);
    expect((await entitledProductIds(user.id)).has(p.id)).toBe(false);
    const second = await createCheckout({ user, items: [p.slug] }, { payments: fakePayments().adapter });
    await fulfillOrder(second.orderId, { provider: 'stripe' });
    const [e] = await sql`select order_id, revoked_at from entitlements where user_id = ${user.id} and product_id = ${p.id}`;
    expect(e).toEqual({ order_id: second.orderId, revoked_at: null });
  });
});

describe('claimFreeProduct', () => {
  it('claims free products idempotently and rejects paid ones', async () => {
    const user = await makeUser();
    const free = await makeProduct({ priceCents: 0 });
    const paid = await makeProduct({ priceCents: 500 });
    const draftFree = await makeProduct({ priceCents: 0, status: 'draft' });

    const [r1, r2] = await Promise.all([claimFreeProduct(user, free.slug), claimFreeProduct(user, free.slug)]);
    expect([r1.alreadyOwned, r2.alreadyOwned].sort()).toEqual([false, true]);
    const r3 = await claimFreeProduct(user, free.slug);
    expect(r3).toEqual({ orderId: null, alreadyOwned: true });
    const orders = await sql`select status, provider, total_cents from orders where user_id = ${user.id}`;
    expect(orders).toEqual([{ status: 'fulfilled', provider: 'free', total_cents: 0 }]);
    expect((await entitledProductIds(user.id)).has(free.id)).toBe(true);
    const [{ n }] = await sql`select count(*)::int as n from analytics_events where name = 'claim_free' and user_id = ${user.id}`;
    expect(n).toBe(1);

    await expect(claimFreeProduct(user, paid.slug)).rejects.toMatchObject({ status: 402 });
    await expect(claimFreeProduct(user, draftFree.slug)).rejects.toMatchObject({ status: 404 });
    expect((await entitledProductIds(user.id)).has(paid.id)).toBe(false);
  });
});

describe('product file downloads', () => {
  it('requires an entitlement to the file product (bundles count)', async () => {
    const owner = await makeUser();
    const other = await makeUser();
    const p = await makeProduct({ priceCents: 1000, kind: 'asset_pack' });
    const bundle = await makeProduct({ priceCents: 1000, kind: 'bundle', bundleOf: [p.id] });
    const [file] = await sql<{ id: string }[]>`
      insert into product_files (product_id, storage_key, filename, mime, bytes) values (${p.id}, ${`products/${p.id}/f/pack.zip`}, 'pack.zip', 'application/zip', 10) returning id`;
    await sql`insert into entitlements (user_id, product_id, source) values (${owner.id}, ${bundle.id}, 'grant')`;
    const url = await productFileDownloadUrl(owner.id, file.id);
    expect(url).toContain(`products/${p.id}/f/pack.zip`);
    await expect(productFileDownloadUrl(other.id, file.id)).rejects.toMatchObject({ status: 403 });
    await expect(productFileDownloadUrl(owner.id, '00000000-0000-0000-0000-000000000000')).rejects.toMatchObject({ status: 404 });
    await expect(productFileDownloadUrl(owner.id, 'not-a-uuid')).rejects.toMatchObject({ status: 404 });
  });
});
