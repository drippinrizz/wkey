import 'server-only';
import Stripe from 'stripe';
import { sql } from '@/server/db';
import { serverEnv } from '@/lib/env';
import { HttpError } from '@/server/http';
import { merchSessionPaid, merchSessionClosed, merchRefunded } from '@/server/merch-orders';
import { creditsSessionPaid, creditsSessionClosed, creditsRefunded } from '@/server/credits';
import { syncBuddySubscription } from './buddy-subscriptions';

/**
 * Stripe webhook processing. The route verifies the signature (verifyStripeEvent) and hands the verified
 * event to handleStripeEvent, which:
 *   1. records the event in payment_events (primary key = event id) — the idempotency key;
 *      a duplicate delivery is a no-op unless the previous attempt errored (then it is retried);
 *   2. loads the order from the DB (metadata is never trusted on its own) and verifies amount/currency;
 *   3. applies the state change; sets processed_at or error.
 */

export const HANDLED_EVENTS = [
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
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

/** Route verified Stripe events to their local order or membership. */
async function processEvent(event: Stripe.Event): Promise<WebhookOutcome> {
  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      if (sub.metadata.kind==='buddy_plan' && sub.metadata.buddy_subscription_id &&
          await syncBuddySubscription(sub.id,sub.metadata.buddy_subscription_id)) return {status:'processed',action:'buddy_plan_synced'};
      return {status:'ignored',reason:'Unrelated subscription'};
    }
    case 'invoice.paid':
    case 'invoice.payment_failed': {
      const details = event.data.object.parent?.subscription_details;
      const id = idOf(details?.subscription);
      if (id && details?.metadata?.kind==='buddy_plan' && await syncBuddySubscription(id,details.metadata.buddy_subscription_id))
        return {status:'processed',action:'buddy_billing_cycle_synced'};
      return {status:'ignored',reason:'Unrelated invoice'};
    }
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object;
      if (session.metadata?.kind==='buddy_plan' && idOf(session.subscription)) {
        const synced=await syncBuddySubscription(idOf(session.subscription)!,session.metadata.buddy_subscription_id);
        return synced ? {status:'processed',action:'buddy_plan_synced'} : {status:'flagged',reason:'Unknown buddy subscription'};
      }
      if (session.metadata?.kind === 'merch') return merchSessionPaid(session);
      if (session.metadata?.kind === 'credits') return creditsSessionPaid(session);
      return { status: 'flagged', reason: `session ${session.id} is not a merch or credits checkout (pre-pivot order?)` };
    }
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const session = event.data.object;
      const closed = event.type === 'checkout.session.expired' ? 'expired' : 'failed';
      if (session.metadata?.kind==='buddy_plan') {
        await sql`update buddy_subscriptions set status='expired' where id=${session.metadata.buddy_subscription_id}
          and status='checkout' and (checkout_id is null or checkout_id=${session.id})`;
        return {status:'processed',action:'buddy_checkout_closed'};
      }
      if (session.metadata?.kind === 'merch') return merchSessionClosed(session, closed);
      if (session.metadata?.kind === 'credits') return creditsSessionClosed(session, closed);
      return { status: 'ignored', reason: `session ${session.id} is not a merch or credits checkout` };
    }
    case 'charge.refunded': {
      const charge = event.data.object;
      const pi = idOf(charge.payment_intent);
      if (!pi) return { status: 'ignored', reason: 'charge has no payment_intent' };
      return (await merchRefunded(pi)) ?? (await creditsRefunded(pi, charge.refunded)) ?? { status: 'ignored', reason: `no merch or credits purchase for payment_intent ${pi}` };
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
    const membershipEvent = event.type.startsWith('customer.subscription.') || event.type.startsWith('invoice.') ||
      (event.type.startsWith('checkout.session.') && (event.data.object as Stripe.Checkout.Session).metadata?.kind==='buddy_plan');
    if (!prev || prev.processed_at || (!prev.error && !membershipEvent)) return { status: 'duplicate' };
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
