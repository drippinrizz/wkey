import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { PromoInput, promoState } from '@/server/admin/validation';
import { createPromo, getPromo, setPromoActive, updatePromo } from '@/server/admin/promos';
import { adminRegrantOrder, getOrderDetail, listOrders, markOrderRefunded, setEntitlementRevoked } from '@/server/admin/orders';
import { getCustomer, grantProduct, searchCustomers, setCustomerRole } from '@/server/admin/customers';
import { requeueJob, MAX_ADMIN_REQUEUES } from '@/server/admin/jobs';
import { entitledProductIds } from '@/server/entitlements';
import { cleanup, makeProduct, makeUser, tag } from './admin-helpers';

const users: string[] = [];
const products: string[] = [];
const promos: string[] = [];
afterAll(async () => {
  await cleanup({ users, products, promos });
  await sql.end();
});

describe('promo codes', () => {
  it('validates input (uppercase, percent ≤ 100, end after start)', () => {
    expect(PromoInput.parse({ code: 'launch20', kind: 'percent', amount: 20 }).code).toBe('LAUNCH20');
    expect(PromoInput.safeParse({ code: 'x', kind: 'percent', amount: 20 }).success).toBe(false);
    expect(PromoInput.safeParse({ code: 'BAD CODE', kind: 'percent', amount: 20 }).success).toBe(false);
    expect(PromoInput.safeParse({ code: 'BIG', kind: 'percent', amount: 120 }).success).toBe(false);
    expect(PromoInput.safeParse({ code: 'FIX', kind: 'fixed', amount: 500 }).success).toBe(true);
    expect(PromoInput.safeParse({ code: 'WIN', kind: 'fixed', amount: 500, startsAt: '2026-12-02T00:00:00Z', endsAt: '2026-12-01T00:00:00Z' }).success).toBe(false);
    expect(PromoInput.parse({ code: 'ALL', kind: 'fixed', amount: 5, productIds: [] }).productIds).toBeNull();
  });

  it('derives state', () => {
    const base = { active: true, startsAt: null, endsAt: null, maxRedemptions: null, redemptions: 0 };
    const now = new Date('2026-11-28T12:00:00Z');
    expect(promoState(base, now)).toBe('live');
    expect(promoState({ ...base, active: false }, now)).toBe('inactive');
    expect(promoState({ ...base, startsAt: '2026-12-01T00:00:00Z' }, now)).toBe('scheduled');
    expect(promoState({ ...base, endsAt: '2026-11-01T00:00:00Z' }, now)).toBe('expired');
    expect(promoState({ ...base, maxRedemptions: 5, redemptions: 5 }, now)).toBe('exhausted');
  });

  it('creates, rejects duplicates, attributes revenue, toggles active', async () => {
    const code = `T${tag().toUpperCase()}`;
    const p = await makeProduct();
    products.push(p.id);
    const { id } = await createPromo(PromoInput.parse({ code, kind: 'percent', amount: 10, productIds: [p.id] }));
    promos.push(id);
    await expect(createPromo(PromoInput.parse({ code: code.toLowerCase(), kind: 'percent', amount: 10 }))).rejects.toMatchObject({ status: 409 });
    await expect(createPromo(PromoInput.parse({ code: `${code}X`, kind: 'percent', amount: 10, productIds: [crypto.randomUUID()] }))).rejects.toMatchObject({ status: 400 });
    const u = await makeUser();
    users.push(u.id);
    await sql`insert into orders (user_id, status, subtotal_cents, discount_cents, total_cents, promo_code_id) values (${u.id}, 'fulfilled', 1000, 100, 900, ${id}), (${u.id}, 'pending', 1000, 100, 900, ${id})`;
    const promo = (await getPromo(id))!;
    expect(promo).toMatchObject({ orders: 1, revenueCents: 900, discountCents: 100, state: 'live' });
    expect((await setPromoActive(id, false)).active).toBe(false);
    await updatePromo(id, PromoInput.parse({ code, kind: 'fixed', amount: 300, active: true }));
    expect((await getPromo(id))!).toMatchObject({ kind: 'fixed', amount: 300, productIds: null, state: 'live' });
  });
});

describe('orders: admin fulfilment, refunds, entitlements', () => {
  it('re-runs fulfilment idempotently (bundles expand, revoked rows reactivate, promo counted once)', async () => {
    const u = await makeUser();
    users.push(u.id);
    const a = await makeProduct({ priceCents: 1000 });
    const b = await makeProduct({ priceCents: 2000 });
    const bundle = await makeProduct({ priceCents: 2500, kind: 'bundle' });
    products.push(a.id, b.id, bundle.id);
    await sql`insert into bundle_items values (${bundle.id}, ${a.id}), (${bundle.id}, ${b.id})`;
    const { id: promoId } = await createPromo(PromoInput.parse({ code: `F${tag().toUpperCase()}`, kind: 'percent', amount: 10 }));
    promos.push(promoId);
    const [o] = await sql<{ id: string }[]>`
      insert into orders (user_id, email, status, provider, subtotal_cents, total_cents, promo_code_id, paid_at) values (${u.id}, ${u.email}, 'paid', 'stripe', 2500, 2500, ${promoId}, now()) returning id`;
    await sql`insert into order_items (order_id, product_id, name, unit_price_cents, total_cents) values (${o.id}, ${bundle.id}, 'Bundle', 2500, 2500)`;
    // pre-existing revoked entitlement for a child
    await sql`insert into entitlements (user_id, product_id, source, revoked_at) values (${u.id}, ${a.id}, 'purchase', now())`;

    let d = (await getOrderDetail(o.id))!;
    expect(d.needsFulfillment).toBe(true);

    const r1 = await adminRegrantOrder(o.id);
    expect(r1).toEqual({ granted: 2, reactivated: 1, transitioned: true });
    const r2 = await adminRegrantOrder(o.id);
    expect(r2).toEqual({ granted: 0, reactivated: 0, transitioned: false });
    const owned = await entitledProductIds(u.id);
    expect([a.id, b.id, bundle.id].every((x) => owned.has(x))).toBe(true);
    expect((await getPromo(promoId))!.redemptions).toBe(1);
    d = (await getOrderDetail(o.id))!;
    expect(d.order.status).toBe('fulfilled');
    expect(d.needsFulfillment).toBe(false);

    // manual grant survives a refund; order-granted access is revoked
    const c = await makeProduct();
    products.push(c.id);
    await grantProduct(u.id, c.id);
    const { revoked } = await markOrderRefunded(o.id);
    expect(revoked).toBe(3);
    const after = await entitledProductIds(u.id);
    expect(after.has(bundle.id) || after.has(a.id)).toBe(false);
    expect(after.has(c.id)).toBe(true);
    expect((await markOrderRefunded(o.id)).revoked).toBe(0);
    await expect(adminRegrantOrder(o.id)).rejects.toMatchObject({ status: 409 });

    // single entitlement restore
    const ent = d.entitlements.find((e) => e.productId === bundle.id)!;
    const restored = await setEntitlementRevoked(ent.id, false);
    expect(restored.revokedAt).toBeNull();
  });

  it('refuses to fulfil unpaid orders and lists/filters orders', async () => {
    const u = await makeUser();
    users.push(u.id);
    const [o] = await sql<{ id: string }[]>`insert into orders (user_id, email, status, provider, total_cents) values (${u.id}, ${u.email}, 'pending', 'stripe', 500) returning id`;
    await expect(adminRegrantOrder(o.id)).rejects.toMatchObject({ status: 409 });
    const byEmail = await listOrders({ q: u.email });
    expect(byEmail.rows.map((r) => r.id)).toEqual([o.id]);
    const byPrefix = await listOrders({ q: o.id.slice(0, 8) });
    expect(byPrefix.rows.some((r) => r.id === o.id)).toBe(true);
    expect((await listOrders({ q: u.email, status: 'paid' })).total).toBe(0);
    expect((await listOrders({ q: "'; drop table orders; --" })).total).toBe(0);
  });
});

describe('customers', () => {
  it('grants products, searches, and protects against self role changes', async () => {
    const admin = await makeUser();
    const u = await makeUser();
    users.push(admin.id, u.id);
    const p = await makeProduct();
    products.push(p.id);
    expect((await grantProduct(u.id, p.id)).created).toBe(true);
    expect((await grantProduct(u.id, p.id)).created).toBe(false);
    const c = (await getCustomer(u.id))!;
    expect(c.entitlements[0]).toMatchObject({ productId: p.id, source: 'grant', revokedAt: null });
    expect((await searchCustomers({ q: u.email })).map((x) => x.id)).toEqual([u.id]);
    await expect(setCustomerRole(admin.id, admin.id, 'customer')).rejects.toMatchObject({ status: 403 });
    expect((await setCustomerRole(admin.id, u.id, 'admin')).role).toBe('admin');
    expect((await setCustomerRole(admin.id, u.id, 'customer')).role).toBe('customer');
    await expect(grantProduct(crypto.randomUUID(), p.id)).rejects.toMatchObject({ status: 404 });
  });
});

describe('export jobs', () => {
  it('requeues failed jobs only, with an attempt cap', async () => {
    const u = await makeUser();
    users.push(u.id);
    const [j] = await sql<{ id: string }[]>`
      insert into export_jobs (user_id, template_id, artboard_id, format, status, input, error, attempts, finished_at)
      values (${u.id}, 'x', 'a', 'png', 'failed', '{}', 'boom', 1, now()) returning id`;
    expect(await requeueJob(j.id)).toEqual({ id: j.id, attempts: 2 });
    const [row] = await sql`select status, error, finished_at from export_jobs where id = ${j.id}`;
    expect(row).toMatchObject({ status: 'queued', error: null, finished_at: null });
    await expect(requeueJob(j.id)).rejects.toMatchObject({ status: 409 });
    await sql`update export_jobs set status = 'failed', attempts = ${MAX_ADMIN_REQUEUES} where id = ${j.id}`;
    await expect(requeueJob(j.id)).rejects.toMatchObject({ status: 409 });
  });
});
