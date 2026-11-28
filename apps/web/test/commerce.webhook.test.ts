import { describe, it, expect, afterAll } from 'vitest';
import Stripe from 'stripe';
import { sql } from '@/server/db';
import { createCheckout } from '@/server/commerce/checkout';
import { handleStripeEvent, verifyStripeEvent } from '@/server/commerce/webhook';
import type { PaymentsAdapter } from '@/server/commerce/payments';
import { entitledProductIds } from '@/server/entitlements';
import { makeProduct, makeUser, rand } from './commerce-fixtures';

afterAll(async () => {
  await sql.end();
});

const SECRET = 'whsec_test_' + 'x'.repeat(24);
const stripe = new Stripe('sk_test_dummy');

/** Sign a payload exactly like Stripe does and run it through the same verify + handle path as the route. */
async function deliver(event: Record<string, unknown>) {
  const payload = JSON.stringify(event);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return handleStripeEvent(verifyStripeEvent(payload, header, SECRET));
}

async function stripeOrder(priceCents = 2000) {
  const user = await makeUser();
  const product = await makeProduct({ priceCents });
  const sessionId = `cs_test_${rand()}`;
  const payments: PaymentsAdapter = { provider: 'stripe', createSession: async () => ({ url: 'https://checkout.stripe.test', sessionId }) };
  const { orderId } = await createCheckout({ user, items: [product.slug] }, { payments });
  return { user, product, sessionId, orderId };
}

function sessionEvent(type: string, o: { sessionId: string; orderId: string; userId: string; amount: number; paymentStatus?: string; pi?: string }) {
  return {
    id: `evt_${rand()}`,
    object: 'event',
    type,
    api_version: '2025-01-01',
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: o.sessionId,
        object: 'checkout.session',
        amount_total: o.amount,
        currency: 'usd',
        payment_status: o.paymentStatus ?? 'paid',
        payment_intent: o.pi ?? `pi_${rand()}`,
        client_reference_id: o.userId,
        metadata: { order_id: o.orderId },
      },
    },
  };
}

describe('stripe webhook', () => {
  it('rejects bad signatures', () => {
    const payload = JSON.stringify({ id: 'evt_x', object: 'event' });
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_other' });
    expect(() => verifyStripeEvent(payload, header, SECRET)).toThrow(/signature/i);
    expect(() => verifyStripeEvent(payload, null, SECRET)).toThrow(/signature/i);
    expect(() => verifyStripeEvent(payload.replace('evt_x', 'evt_y'), stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET }), SECRET)).toThrow();
  });

  it('fulfils on checkout.session.completed and treats redeliveries as no-ops', async () => {
    const o = await stripeOrder(2000);
    const event = sessionEvent('checkout.session.completed', { sessionId: o.sessionId, orderId: o.orderId, userId: o.user.id, amount: 2000, pi: 'pi_abc' });
    expect(await deliver(event)).toMatchObject({ status: 'processed', action: 'fulfilled', orderId: o.orderId });
    expect(await deliver(event)).toEqual({ status: 'duplicate' });
    const [order] = await sql`select status, provider, stripe_payment_intent_id from orders where id = ${o.orderId}`;
    expect(order).toEqual({ status: 'fulfilled', provider: 'stripe', stripe_payment_intent_id: 'pi_abc' });
    expect((await entitledProductIds(o.user.id)).has(o.product.id)).toBe(true);
    const [pe] = await sql`select type, processed_at, error from payment_events where id = ${event.id}`;
    expect(pe.type).toBe('checkout.session.completed');
    expect(pe.processed_at).toBeInstanceOf(Date);
    expect(pe.error).toBeNull();

    // a different event for the same session (e.g. async success after completion) is also safe
    const again = sessionEvent('checkout.session.async_payment_succeeded', { sessionId: o.sessionId, orderId: o.orderId, userId: o.user.id, amount: 2000 });
    expect(await deliver(again)).toMatchObject({ status: 'processed', action: 'already_fulfilled' });
    const [{ n }] = await sql`select count(*)::int as n from entitlements where user_id = ${o.user.id}`;
    expect(n).toBe(1);
  });

  it('waits for async payments, then fulfils on async_payment_succeeded', async () => {
    const o = await stripeOrder(1500);
    const pending = sessionEvent('checkout.session.completed', { sessionId: o.sessionId, orderId: o.orderId, userId: o.user.id, amount: 1500, paymentStatus: 'unpaid' });
    expect(await deliver(pending)).toMatchObject({ status: 'ignored' });
    expect((await sql`select status from orders where id = ${o.orderId}`)[0].status).toBe('pending');
    const ok = sessionEvent('checkout.session.async_payment_succeeded', { sessionId: o.sessionId, orderId: o.orderId, userId: o.user.id, amount: 1500 });
    expect(await deliver(ok)).toMatchObject({ status: 'processed', action: 'fulfilled' });
  });

  it('flags amount mismatches and never fulfils them', async () => {
    const o = await stripeOrder(2000);
    const event = sessionEvent('checkout.session.completed', { sessionId: o.sessionId, orderId: o.orderId, userId: o.user.id, amount: 100 });
    expect(await deliver(event)).toMatchObject({ status: 'flagged' });
    expect((await sql`select status from orders where id = ${o.orderId}`)[0].status).toBe('pending');
    expect((await entitledProductIds(o.user.id)).size).toBe(0);
    const [pe] = await sql`select error from payment_events where id = ${event.id}`;
    expect(pe.error).toMatch(/amount_mismatch/);
  });

  it('does not trust metadata: a session must match the stored session id and user', async () => {
    const victim = await stripeOrder(2000);
    const attacker = await makeUser('attacker');
    // forged session id pointing at someone else's order via metadata
    const forged = sessionEvent('checkout.session.completed', { sessionId: `cs_test_${rand()}`, orderId: victim.orderId, userId: attacker.id, amount: 2000 });
    expect(await deliver(forged)).toMatchObject({ status: 'flagged' });
    expect((await sql`select status from orders where id = ${victim.orderId}`)[0].status).toBe('pending');
  });

  it('marks expired / failed sessions without touching fulfilled orders', async () => {
    const o = await stripeOrder(2000);
    expect(await deliver(sessionEvent('checkout.session.expired', { sessionId: o.sessionId, orderId: o.orderId, userId: o.user.id, amount: 2000, paymentStatus: 'unpaid' }))).toMatchObject({ action: 'expired' });
    expect((await sql`select status from orders where id = ${o.orderId}`)[0].status).toBe('expired');

    const f = await stripeOrder(2000);
    expect(await deliver(sessionEvent('checkout.session.async_payment_failed', { sessionId: f.sessionId, orderId: f.orderId, userId: f.user.id, amount: 2000, paymentStatus: 'unpaid' }))).toMatchObject({ action: 'failed' });
    expect((await sql`select status from orders where id = ${f.orderId}`)[0].status).toBe('failed');
  });

  it('charge.refunded revokes the order entitlements (full refunds only)', async () => {
    const o = await stripeOrder(2000);
    const pi = `pi_${rand()}`;
    await deliver(sessionEvent('checkout.session.completed', { sessionId: o.sessionId, orderId: o.orderId, userId: o.user.id, amount: 2000, pi }));
    const charge = (refunded: boolean, amountRefunded: number) => ({
      id: `evt_${rand()}`,
      object: 'event',
      type: 'charge.refunded',
      api_version: '2025-01-01',
      created: Math.floor(Date.now() / 1000),
      data: { object: { id: `ch_${rand()}`, object: 'charge', amount: 2000, amount_refunded: amountRefunded, refunded, payment_intent: pi } },
    });
    expect(await deliver(charge(false, 500))).toMatchObject({ status: 'flagged' });
    expect((await entitledProductIds(o.user.id)).has(o.product.id)).toBe(true);
    expect(await deliver(charge(true, 2000))).toMatchObject({ status: 'processed', action: 'refunded (revoked 1)' });
    const [order] = await sql`select status, refunded_at from orders where id = ${o.orderId}`;
    expect(order.status).toBe('refunded');
    expect(order.refunded_at).toBeInstanceOf(Date);
    expect((await entitledProductIds(o.user.id)).has(o.product.id)).toBe(false);
  });

  it('retries an event whose previous processing errored', async () => {
    const o = await stripeOrder(2000);
    const event = sessionEvent('checkout.session.completed', { sessionId: o.sessionId, orderId: o.orderId, userId: o.user.id, amount: 2000 });
    // simulate a crashed first attempt
    await sql`insert into payment_events (id, type, payload, error) values (${event.id}, ${event.type}, ${sql.json(event as never)}, 'connection reset')`;
    expect(await deliver(event)).toMatchObject({ status: 'processed', action: 'fulfilled' });
    const [pe] = await sql`select processed_at, error from payment_events where id = ${event.id}`;
    expect(pe.error).toBeNull();
    expect(pe.processed_at).toBeInstanceOf(Date);
  });

  it('ignores unrelated event types but records them once', async () => {
    const event = { id: `evt_${rand()}`, object: 'event', type: 'customer.created', api_version: '2025-01-01', created: 1, data: { object: { id: 'cus_1', object: 'customer' } } };
    expect(await deliver(event)).toMatchObject({ status: 'ignored' });
    expect(await deliver(event)).toEqual({ status: 'duplicate' });
  });
});
