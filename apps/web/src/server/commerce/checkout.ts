import 'server-only';
import { z } from 'zod';
import { sql } from '@/server/db';
import { track } from '@/server/analytics';
import { HttpError, badRequest } from '@/server/http';
import { MIN_CHARGE_CENTS, payableLines, quote, formatCents } from './pricing';
import { fulfillOrder } from './fulfill';
import { paymentsAdapter, type PaymentsAdapter } from './payments';

const attrString = z.string().trim().max(200);

export const CartBody = z.object({
  items: z.array(z.string().trim().min(1).max(120)).max(200),
  promoCode: z.string().trim().max(40).nullish(),
});

export const CheckoutBody = CartBody.extend({
  items: CartBody.shape.items.min(1, 'Your cart is empty'),
  attribution: z
    .object({
      utm_source: attrString,
      utm_medium: attrString,
      utm_campaign: attrString,
      utm_content: attrString,
      utm_term: attrString,
      referrer: z.string().trim().max(500),
      ref: attrString,
    })
    .partial()
    .optional(),
});
export type CheckoutBody = z.infer<typeof CheckoutBody>;

async function supersedePendingOrders(userId: string) {
  const rows = await sql<{ id: string; stripe_checkout_session_id: string | null; provider: string }[]>`
    update orders set status = 'expired' where user_id = ${userId} and status = 'pending'
    returning id, stripe_checkout_session_id, provider`;
  const stripeSessions = rows.filter((r) => r.provider === 'stripe' && r.stripe_checkout_session_id);
  if (!stripeSessions.length) return;
  const payments = paymentsAdapter();
  for (const r of stripeSessions) await payments.expireSession?.(r.stripe_checkout_session_id!).catch(() => {});
}

export type CheckoutResult = { kind: 'redirect'; url: string; orderId: string } | { kind: 'fulfilled'; orderId: string };

/**
 * Re-price the cart on the server, persist a pending order (+ snapshot line items), then either fulfil
 * immediately (total 0) or hand off to the payments adapter.
 */
export async function createCheckout(
  input: { user: { id: string; email: string | null }; items: string[]; promoCode?: string | null; attribution?: Record<string, string | undefined> },
  deps: { payments?: PaymentsAdapter } = {},
): Promise<CheckoutResult> {
  // One open checkout per user: supersede earlier pending orders (and their Stripe sessions) so the same
  // promo or product can't be paid through several parallel checkouts.
  await supersedePendingOrders(input.user.id);
  const q = await quote({ slugs: input.items, promoCode: input.promoCode, userId: input.user.id });
  if (q.unavailable.length) {
    throw new HttpError(409, 'unavailable', 'Some items in your cart are no longer available. Remove them and try again.', { unavailable: q.unavailable });
  }
  const lines = payableLines(q);
  if (!q.lines.length) throw badRequest('Your cart is empty');
  if (!lines.length) throw new HttpError(409, 'already_owned', 'You already own everything in your cart — find it in your library.');
  if (q.promo && !q.promo.applied) throw new HttpError(400, 'promo_invalid', q.promo.message, { promo: q.promo });
  if (q.totalCents > 0 && q.totalCents < MIN_CHARGE_CENTS) {
    throw badRequest(`Order totals between $0.01 and ${formatCents(MIN_CHARGE_CENTS)} can't be charged. Add an item or remove the code.`);
  }

  const free = q.totalCents === 0;
  const payments = free ? null : (deps.payments ?? paymentsAdapter());
  const provider = free ? 'free' : payments!.provider;
  const attribution = Object.fromEntries(Object.entries(input.attribution ?? {}).filter(([, v]) => typeof v === 'string' && v.length > 0));

  const orderId = await sql.begin(async (tx) => {
    const [order] = await tx<{ id: string }[]>`
      insert into orders (user_id, email, status, provider, currency, subtotal_cents, discount_cents, total_cents, promo_code_id, attribution)
      values (${input.user.id}, ${input.user.email}, 'pending', ${provider}, ${q.currency}, ${q.subtotalCents}, ${q.discountCents}, ${q.totalCents},
        ${q.promoCodeId}, ${tx.json(attribution)})
      returning id`;
    for (const l of lines) {
      await tx`
        insert into order_items (order_id, product_id, name, unit_price_cents, discount_cents, total_cents)
        values (${order.id}, ${l.productId}, ${l.name}, ${l.unitPriceCents}, ${l.discountCents}, ${l.totalCents})`;
    }
    return order.id;
  });

  await track(
    'begin_checkout',
    { orderId, totalCents: q.totalCents, items: lines.map((l) => l.slug), promo: q.promo?.applied ? q.promo.code : null, provider },
    { userId: input.user.id },
  );

  if (free) {
    await fulfillOrder(orderId, { provider: 'free' });
    return { kind: 'fulfilled', orderId };
  }

  try {
    const session = await payments!.createSession({
      orderId,
      userId: input.user.id,
      email: input.user.email,
      currency: q.currency,
      totalCents: q.totalCents,
      lines: lines.map((l) => ({ name: l.name, description: l.product.tagline, imageUrl: l.product.media[0]?.url ?? null, amountCents: l.totalCents })),
    });
    if (session.sessionId) await sql`update orders set stripe_checkout_session_id = ${session.sessionId} where id = ${orderId}`;
    return { kind: 'redirect', url: session.url, orderId };
  } catch (err) {
    await sql`update orders set status = 'failed' where id = ${orderId} and status = 'pending'`;
    if (err instanceof HttpError) throw err;
    console.error('[checkout] payment session failed', orderId, err);
    throw new HttpError(502, 'payments_error', 'We could not start checkout. Please try again in a moment.');
  }
}
