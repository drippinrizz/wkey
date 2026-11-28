import 'server-only';
import Stripe from 'stripe';
import { sql } from '@/server/db';
import { serverEnv } from '@/lib/env';
import { HttpError } from '@/server/http';
import { fulfillOrder, markOrderUnpaid, refundOrder } from './fulfill';
import type { OrderRow } from './orders';
import { merchSessionPaid, merchSessionClosed, merchRefunded } from '@/server/merch-orders';
import { creditsSessionPaid, creditsSessionClosed, creditsRefunded } from '@/server/credits';

/**
 * Stripe webhook processing. The route verifies the signature (verifyStripeEvent) and hands the verified
 * event to handleStripeEvent, which:
 *   1. records the event in payment_events (primary key = event id) — the idempotency key;
 *      a duplicate delivery is a no-op unless the previous attempt errored (then it is retried);
 *   2. loads the order from the DB (metadata is never trusted on its own) and verifies amount/currency;
 *   3. applies the state change; sets processed_at or error.
 */

export const HANDLED_EVENTS = [
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
  'charge.refunded',
] as const;

// Signature verification needs no API key; a keyless client is fine for it.
const verifier = new Stripe('sk_test_signature_verification_only');

export function verifyStripeEvent(rawBody: string, signature: string | null, secret = serverEnv().stripeWebhookSecret): Stripe.Event {
  if (!secret) throw new HttpError(503, 'webhook_unconfigured', 'STRIPE_WEBHOOK_SECRET is not set');
  if (!signature) throw new HttpError(400, 'bad_signature', 'Missing Stripe-Signature header');
  try {
    return verifier.webhooks.constructEvent(rawBody, signature, secret);
  } catch {
    throw new HttpError(400, 'bad_signature', 'Invalid webhook signature');
  }
}

export type WebhookOutcome =
  | { status: 'duplicate' }
  | { status: 'ignored'; reason: string }
  | { status: 'processed'; action: string; orderId?: string }
  | { status: 'flagged'; reason: string; orderId?: string };

function idOf(x: string | { id: string } | null | undefined): string | null {
  if (!x) return null;
  return typeof x === 'string' ? x : x.id;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Resolve the order a Checkout Session belongs to — by the session id we stored, never by metadata alone. */
async function orderForSession(session: Stripe.Checkout.Session): Promise<OrderRow | null> {
  const [bySession] = await sql<OrderRow[]>`select * from orders where stripe_checkout_session_id = ${session.id}`;
  let order: OrderRow | null = bySession ?? null;
  if (!order) {
    // Fallback for the (theoretical) race where the webhook beats our session-id write: the metadata order
    // must exist, be a Stripe order and not be linked to a different session.
    const metaId = session.metadata?.order_id;
    if (!metaId || !UUID.test(metaId)) return null;
    const [byMeta] = await sql<OrderRow[]>`
      select * from orders where id = ${metaId} and provider = 'stripe' and stripe_checkout_session_id is null`;
    if (!byMeta) return null;
    await sql`update orders set stripe_checkout_session_id = ${session.id} where id = ${byMeta.id} and stripe_checkout_session_id is null`;
    order = byMeta;
  }
  if (session.client_reference_id && session.client_reference_id !== order.user_id) return null;
  return order;
}

async function processEvent(event: Stripe.Event): Promise<WebhookOutcome> {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object;
      if (session.metadata?.kind === 'merch') return merchSessionPaid(session);
      if (session.metadata?.kind === 'credits') return creditsSessionPaid(session);
      const order = await orderForSession(session);
      if (!order) return { status: 'flagged', reason: `no matching order for session ${session.id}` };
      const pi = idOf(session.payment_intent);
      if (session.payment_status !== 'paid') {
        // async payment methods: wait for checkout.session.async_payment_succeeded
        if (pi) await sql`update orders set stripe_payment_intent_id = ${pi} where id = ${order.id}`;
        return { status: 'ignored', reason: `payment_status=${session.payment_status}` };
      }
      if (session.amount_total !== order.total_cents || (session.currency ?? '').toLowerCase() !== order.currency.toLowerCase()) {
        if (pi) await sql`update orders set stripe_payment_intent_id = ${pi} where id = ${order.id}`;
        console.error('[stripe] amount mismatch. Order NOT fulfilled', { orderId: order.id, expected: order.total_cents, got: session.amount_total, currency: session.currency });
        return {
          status: 'flagged',
          reason: `amount_mismatch: order ${order.id} expects ${order.total_cents} ${order.currency}, session paid ${session.amount_total} ${session.currency}`,
          orderId: order.id,
        };
      }
      if (order.status === 'refunded') {
        // late/duplicate completion after a refund: acknowledge (no Stripe retry storm) and leave it for the admin
        return { status: 'flagged', reason: `order ${order.id} already refunded; completion event not applied`, orderId: order.id };
      }
      const res = await fulfillOrder(order.id, { provider: 'stripe', paymentIntentId: pi });
      return { status: 'processed', action: res.fulfilled ? 'fulfilled' : 'already_fulfilled', orderId: order.id };
    }
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const session = event.data.object;
      if (session.metadata?.kind === 'merch') return merchSessionClosed(session, event.type === 'checkout.session.expired' ? 'expired' : 'failed');
      if (session.metadata?.kind === 'credits') return creditsSessionClosed(session, event.type === 'checkout.session.expired' ? 'expired' : 'failed');
      const order = await orderForSession(session);
      if (!order) return { status: 'ignored', reason: `no matching order for session ${session.id}` };
      const status = event.type === 'checkout.session.expired' ? 'expired' : 'failed';
      const changed = await markOrderUnpaid(order.id, status);
      return { status: 'processed', action: changed ? status : `unchanged(${order.status})`, orderId: order.id };
    }
    case 'charge.refunded': {
      const charge = event.data.object;
      const pi = idOf(charge.payment_intent);
      if (!pi) return { status: 'ignored', reason: 'charge has no payment_intent' };
      const [order] = await sql<OrderRow[]>`select * from orders where stripe_payment_intent_id = ${pi}`;
      if (!order) return (await merchRefunded(pi)) ?? (await creditsRefunded(pi, charge.refunded)) ?? { status: 'ignored', reason: `no order for payment_intent ${pi}` };
      if (!charge.refunded) {
        // partial refund: keep access, leave a trace for the admin
        return { status: 'flagged', reason: `partial refund ${charge.amount_refunded}/${charge.amount} on order ${order.id}. Access kept`, orderId: order.id };
      }
      const res = await refundOrder(order.id);
      return { status: 'processed', action: res.changed ? `refunded (revoked ${res.revoked})` : 'already_refunded', orderId: order.id };
    }
    default:
      return { status: 'ignored', reason: `unhandled event type ${event.type}` };
  }
}

export async function handleStripeEvent(event: Stripe.Event): Promise<WebhookOutcome> {
  const inserted = await sql`
    insert into payment_events (id, provider, type, payload)
    values (${event.id}, 'stripe', ${event.type}, ${sql.json(event as never)})
    on conflict (id) do nothing
    returning id`;
  if (!inserted.length) {
    // Duplicate delivery. Retry only if the earlier attempt failed (Stripe retries on our 5xx).
    const [prev] = await sql<{ processed_at: Date | null; error: string | null }[]>`select processed_at, error from payment_events where id = ${event.id}`;
    if (!prev || prev.processed_at || !prev.error) return { status: 'duplicate' };
  }
  try {
    const outcome = await processEvent(event);
    const note = outcome.status === 'flagged' ? outcome.reason : null;
    await sql`update payment_events set processed_at = now(), error = ${note} where id = ${event.id}`;
    return outcome;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await sql`update payment_events set error = ${message.slice(0, 1000)} where id = ${event.id}`;
    throw err;
  }
}
