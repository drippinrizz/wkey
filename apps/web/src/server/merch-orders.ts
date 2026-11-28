import 'server-only';
import type Stripe from 'stripe';
import { sql } from '@/server/db';
import { serverEnv } from '@/lib/env';
import { HttpError } from '@/server/http';
import { stripeClient, absoluteHttpsImage, SESSION_TTL_SECONDS } from '@/server/commerce/payments';
import { merchEnabled, merchLine, woo } from '@/server/merch';

/**
 * Merch checkout on wkeyclub.com: price on the server from WooCommerce, take payment with Stripe Checkout,
 * then (from the Stripe webhook) create a paid order in WooCommerce for Tapstitch to fulfil.
 *
 * Env (all optional):
 *   MERCH_SHIPPING_CENTS   flat shipping per order, default 800 ($8)
 *   MERCH_SHIP_COUNTRIES   comma list of ISO countries, default US,CA
 *   MERCH_STRIPE_TAX       "true" to let Stripe Tax calculate sales tax (needs Stripe Tax set up)
 */

interface PricedLine { productId: number; variationId: number; quantity: number; unitCents: number; name: string }
interface MerchOrderRow {
  id: string; status: string; stripe_checkout_session_id: string | null; currency: string;
  subtotal_cents: number; shipping_cents: number; items: PricedLine[]; woo_order_id: number | null;
}

const shippingCents = () => Math.max(0, parseInt(process.env.MERCH_SHIPPING_CENTS || '800', 10) || 0);
const shipCountries = () =>
  (process.env.MERCH_SHIP_COUNTRIES || 'US,CA').split(',').map((s) => s.trim().toUpperCase()).filter((s) => /^[A-Z]{2}$/.test(s)) as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[];

export async function createMerchCheckout(items: { variantId: string; quantity: number }[]): Promise<string> {
  if (!merchEnabled()) throw new HttpError(503, 'merch_off', 'Merch checkout is not set up yet');
  const { siteUrl } = serverEnv();

  // merge duplicate variants, then price each from WooCommerce
  const qty = new Map<string, number>();
  for (const i of items) qty.set(i.variantId, Math.min(10, (qty.get(i.variantId) ?? 0) + i.quantity));
  const lines: (PricedLine & { image: string | null })[] = [];
  for (const [variantId, quantity] of qty) {
    const l = await merchLine(variantId);
    if (!l) throw new HttpError(409, 'unavailable', 'One of the items is sold out or no longer available. Remove it and try again');
    lines.push({ ...l, quantity });
  }
  const subtotal = lines.reduce((s, l) => s + l.unitCents * l.quantity, 0);
  const shipping = shippingCents();

  const [order] = await sql<{ id: string }[]>`
    insert into merch_orders (subtotal_cents, shipping_cents, items)
    values (${subtotal}, ${shipping}, ${sql.json(lines.map(({ image: _i, ...l }) => l) as never)})
    returning id`;

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: 'payment',
    line_items: lines.map((l) => {
      const image = absoluteHttpsImage(l.image, siteUrl);
      return {
        quantity: l.quantity,
        price_data: { currency: 'usd', unit_amount: l.unitCents, product_data: { name: l.name.slice(0, 250), ...(image ? { images: [image] } : {}) } },
      };
    }),
    shipping_address_collection: { allowed_countries: shipCountries() },
    shipping_options: [{ shipping_rate_data: { type: 'fixed_amount', display_name: 'Standard shipping', fixed_amount: { amount: shipping, currency: 'usd' } } }],
    ...(process.env.MERCH_STRIPE_TAX === 'true' ? { automatic_tax: { enabled: true } } : {}),
    phone_number_collection: { enabled: true },
    metadata: { kind: 'merch', merch_order_id: order.id },
    payment_intent_data: { metadata: { kind: 'merch', merch_order_id: order.id } },
    success_url: `${siteUrl}/merch/thanks`,
    cancel_url: `${siteUrl}/merch`,
    expires_at: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const session = await stripeClient().checkout.sessions.create(params, { idempotencyKey: `merch-${order.id}` });
  if (!session.url) throw new Error('Stripe returned a session without a URL');
  await sql`update merch_orders set stripe_checkout_session_id = ${session.id}, updated_at = now() where id = ${order.id}`;
  return session.url;
}

function splitName(full: string | null | undefined) {
  const parts = (full ?? '').trim().split(/\s+/);
  return { first_name: parts[0] ?? '', last_name: parts.slice(1).join(' ') };
}

function wooAddress(name: string | null | undefined, a: Stripe.Address | null | undefined) {
  return {
    ...splitName(name),
    address_1: a?.line1 ?? '',
    address_2: a?.line2 ?? '',
    city: a?.city ?? '',
    state: a?.state ?? '',
    postcode: a?.postal_code ?? '',
    country: a?.country ?? '',
  };
}

async function orderFor(session: Stripe.Checkout.Session): Promise<MerchOrderRow | null> {
  const [row] = await sql<MerchOrderRow[]>`select * from merch_orders where stripe_checkout_session_id = ${session.id}`;
  return row ?? null;
}

export type MerchOutcome = { status: 'processed'; action: string } | { status: 'ignored'; reason: string } | { status: 'flagged'; reason: string };

/** checkout.session.completed / async_payment_succeeded for a merch session. Throws on WooCommerce errors so Stripe retries. */
export async function merchSessionPaid(session: Stripe.Checkout.Session): Promise<MerchOutcome> {
  const order = await orderFor(session);
  if (!order) return { status: 'flagged', reason: `no merch order for session ${session.id}` };
  if (order.woo_order_id) return { status: 'processed', action: 'already_forwarded' };
  if (session.payment_status !== 'paid') return { status: 'ignored', reason: `payment_status=${session.payment_status}` };
  if (session.amount_subtotal !== order.subtotal_cents || (session.currency ?? '').toLowerCase() !== 'usd') {
    await sql`update merch_orders set status = 'failed', error = ${'amount mismatch'}, updated_at = now() where id = ${order.id}`;
    return { status: 'flagged', reason: `merch amount mismatch on ${order.id}: expected ${order.subtotal_cents}, got ${session.amount_subtotal}` };
  }

  const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;
  const cust = session.customer_details;
  const ship = session.collected_information?.shipping_details;
  const shippingPaid = (session.total_details?.amount_shipping ?? order.shipping_cents) / 100;
  await sql`update merch_orders set status = 'paid', stripe_payment_intent_id = ${pi}, email = ${cust?.email ?? null}, updated_at = now() where id = ${order.id}`;

  const created = await woo<{ id: number }>('/orders', {
    method: 'POST',
    body: JSON.stringify({
      status: 'processing',
      set_paid: true,
      payment_method: 'stripe',
      payment_method_title: 'Card on wkeyclub.com',
      transaction_id: pi ?? session.id,
      billing: { ...wooAddress(cust?.name, cust?.address), email: cust?.email ?? '', phone: cust?.phone ?? '' },
      shipping: wooAddress(ship?.name ?? cust?.name, ship?.address ?? cust?.address),
      line_items: order.items.map((l) => ({
        product_id: l.productId,
        ...(l.variationId ? { variation_id: l.variationId } : {}),
        quantity: l.quantity,
        subtotal: ((l.unitCents * l.quantity) / 100).toFixed(2),
        total: ((l.unitCents * l.quantity) / 100).toFixed(2),
      })),
      shipping_lines: [{ method_id: 'flat_rate', method_title: 'Standard shipping', total: shippingPaid.toFixed(2) }],
      meta_data: [
        { key: '_wkey_merch_order_id', value: order.id },
        { key: '_wkey_stripe_session', value: session.id },
      ],
    }),
  });
  await sql`update merch_orders set status = 'forwarded', woo_order_id = ${created.id}, error = null, updated_at = now() where id = ${order.id}`;
  return { status: 'processed', action: `forwarded to WooCommerce order ${created.id}` };
}

export async function merchSessionClosed(session: Stripe.Checkout.Session, status: 'expired' | 'failed'): Promise<MerchOutcome> {
  const order = await orderFor(session);
  if (!order) return { status: 'ignored', reason: `no merch order for session ${session.id}` };
  await sql`update merch_orders set status = ${status}, updated_at = now() where id = ${order.id} and status = 'pending'`;
  return { status: 'processed', action: status };
}

/** A refunded merch charge: mark it and flag it. The WooCommerce/Tapstitch order is cancelled by hand. */
export async function merchRefunded(paymentIntentId: string): Promise<MerchOutcome | null> {
  const [row] = await sql<{ id: string; woo_order_id: number | null }[]>`
    update merch_orders set status = 'refunded', updated_at = now() where stripe_payment_intent_id = ${paymentIntentId} returning id, woo_order_id`;
  if (!row) return null;
  return { status: 'flagged', reason: `merch order ${row.id} refunded in Stripe. Cancel WooCommerce order ${row.woo_order_id ?? '(none)'} and the Tapstitch order if it has not shipped` };
}
