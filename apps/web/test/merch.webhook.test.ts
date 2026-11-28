import { describe, it, expect, afterAll, beforeAll, afterEach, vi } from 'vitest';
import Stripe from 'stripe';
import { sql } from '@/server/db';
import { handleStripeEvent, verifyStripeEvent } from '@/server/commerce/webhook';
import { rand } from './commerce-fixtures';

const SECRET = 'whsec_test_' + 'y'.repeat(24);
const stripe = new Stripe('sk_test_dummy');

async function deliver(event: Record<string, unknown>) {
  const payload = JSON.stringify(event);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return handleStripeEvent(verifyStripeEvent(payload, header, SECRET));
}

const items = [{ productId: 11, variationId: 22, quantity: 2, unitCents: 6800, name: 'Key Patch Hoodie, Black, L' }];

async function merchOrder() {
  const sessionId = `cs_test_${rand()}`;
  const [row] = await sql<{ id: string }[]>`
    insert into merch_orders (subtotal_cents, shipping_cents, items, stripe_checkout_session_id)
    values (13600, 800, ${sql.json(items as never)}, ${sessionId}) returning id`;
  return { id: row.id, sessionId };
}

function paidEvent(sessionId: string, orderId: string, subtotal = 13600) {
  return {
    id: `evt_${rand()}`,
    object: 'event',
    type: 'checkout.session.completed',
    api_version: '2025-01-01',
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: sessionId,
        object: 'checkout.session',
        amount_subtotal: subtotal,
        amount_total: subtotal + 800,
        total_details: { amount_shipping: 800 },
        currency: 'usd',
        payment_status: 'paid',
        payment_intent: `pi_${rand()}`,
        metadata: { kind: 'merch', merch_order_id: orderId },
        customer_details: { email: 'buyer@example.com', name: 'Sam Rivera', phone: '+15555550100', address: { line1: '1 Main St', line2: null, city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } },
        collected_information: { shipping_details: { name: 'Sam Rivera', address: { line1: '1 Main St', line2: 'Apt 2', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } } },
      },
    },
  };
}

const calls: { url: string; body: unknown }[] = [];
beforeAll(() => {
  process.env.WOO_URL = 'https://shop.example.test';
  process.env.WOO_CONSUMER_KEY = 'ck_test';
  process.env.WOO_CONSUMER_SECRET = 'cs_test';
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
    return new Response(JSON.stringify({ id: 9000 + calls.length }), { status: 201 });
  });
});
afterEach(() => {
  calls.length = 0;
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await sql.end();
});

describe('merch webhook', () => {
  it('forwards a paid session to WooCommerce once, with the shipping address and Stripe totals', async () => {
    const o = await merchOrder();
    const event = paidEvent(o.sessionId, o.id);
    const first = await deliver(event);
    expect(first).toMatchObject({ status: 'processed' });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://shop.example.test/wp-json/wc/v3/orders');
    const body = calls[0].body as Record<string, any>;
    expect(body.set_paid).toBe(true);
    expect(body.line_items).toEqual([{ product_id: 11, variation_id: 22, quantity: 2, subtotal: '136.00', total: '136.00' }]);
    expect(body.shipping).toMatchObject({ first_name: 'Sam', last_name: 'Rivera', address_2: 'Apt 2', postcode: '78701', country: 'US' });
    expect(body.shipping_lines[0].total).toBe('8.00');

    // a second delivery of the same event, and a fresh event for the same session, do not create a second order
    expect(await deliver(event)).toEqual({ status: 'duplicate' });
    expect(await deliver(paidEvent(o.sessionId, o.id))).toMatchObject({ status: 'processed', action: 'already_forwarded' });
    expect(calls).toHaveLength(1);
    const [row] = await sql`select status, woo_order_id from merch_orders where id = ${o.id}`;
    expect(row).toMatchObject({ status: 'forwarded', woo_order_id: '9001' });
  });

  it('refuses to forward when the paid subtotal does not match the server price', async () => {
    const o = await merchOrder();
    const out = await deliver(paidEvent(o.sessionId, o.id, 100));
    expect(out).toMatchObject({ status: 'flagged' });
    expect(calls).toHaveLength(0);
  });
});
