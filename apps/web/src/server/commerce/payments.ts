import 'server-only';
import Stripe from 'stripe';
import { serverEnv, devAdaptersAllowed } from '@/lib/env';
import { HttpError } from '@/server/http';

/**
 * Payment adapters. Stripe Checkout (test mode until launch) in production; a clearly labelled
 * dev simulator (`/checkout/dev`) when STRIPE_SECRET_KEY is blank — refused in production.
 */

export interface CheckoutLineInput {
  name: string;
  description: string;
  imageUrl: string | null;
  /** per-line amount after discount, integer cents (quantity is always 1 for digital goods) */
  amountCents: number;
}

export interface CheckoutSessionInput {
  orderId: string;
  userId: string;
  email: string | null;
  currency: string;
  totalCents: number;
  lines: CheckoutLineInput[];
}

export interface PaymentsAdapter {
  provider: 'stripe' | 'dev';
  createSession(input: CheckoutSessionInput): Promise<{ url: string; sessionId: string | null }>;
  /** Best-effort: close an open hosted checkout so it can no longer be paid. */
  expireSession?(sessionId: string): Promise<void>;
}

/** Checkout Sessions must expire at least 30 minutes after creation; a small buffer avoids clock-skew rejections. */
export const SESSION_TTL_SECONDS = 30 * 60 + 60;

let client: Stripe | null = null;
export function stripeClient(): Stripe {
  const key = serverEnv().stripeSecretKey;
  if (!key) throw new HttpError(503, 'payments_unavailable', 'Payments are not configured');
  if (!client) client = new Stripe(key, { appInfo: { name: 'WKeyClub' }, maxNetworkRetries: 2 });
  return client;
}

/** Only absolute https URLs are sent to Stripe (it rejects relative/http images). */
export function absoluteHttpsImage(url: string | null | undefined, siteUrl: string): string | null {
  if (!url) return null;
  try {
    const abs = new URL(url, siteUrl);
    return abs.protocol === 'https:' ? abs.toString() : null;
  } catch {
    return null;
  }
}

export function buildStripeSessionParams(input: CheckoutSessionInput, siteUrl: string, nowSeconds = Math.floor(Date.now() / 1000)): Stripe.Checkout.SessionCreateParams {
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = input.lines
    // Stripe rejects zero-amount lines in some configurations; free lines are still recorded in order_items and granted.
    .filter((l) => l.amountCents > 0)
    .map((l) => {
      const productData: Stripe.Checkout.SessionCreateParams.LineItem.PriceData.ProductData = { name: l.name.slice(0, 250) };
      const description = l.description.trim().slice(0, 500);
      if (description) productData.description = description;
      const img = absoluteHttpsImage(l.imageUrl, siteUrl);
      if (img) productData.images = [img];
      return {
        quantity: 1,
        price_data: { currency: input.currency, unit_amount: l.amountCents, product_data: productData },
      };
    });
  const sum = lineItems.reduce((a, li) => a + (li.price_data?.unit_amount ?? 0), 0);
  if (sum !== input.totalCents) throw new Error(`line items (${sum}) do not add up to order total (${input.totalCents})`);
  return {
    mode: 'payment',
    line_items: lineItems,
    metadata: { order_id: input.orderId },
    payment_intent_data: { metadata: { order_id: input.orderId } },
    client_reference_id: input.userId,
    ...(input.email ? { customer_email: input.email } : {}),
    success_url: `${siteUrl}/checkout/success?order=${input.orderId}`,
    cancel_url: `${siteUrl}/cart?canceled=1`,
    expires_at: nowSeconds + SESSION_TTL_SECONDS,
  };
}

export const stripeAdapter: PaymentsAdapter = {
  provider: 'stripe',
  async createSession(input) {
    const params = buildStripeSessionParams(input, serverEnv().siteUrl);
    const session = await stripeClient().checkout.sessions.create(params, { idempotencyKey: `checkout-${input.orderId}` });
    if (!session.url) throw new Error('Stripe returned a session without a URL');
    return { url: session.url, sessionId: session.id };
  },
  async expireSession(sessionId) {
    await stripeClient().checkout.sessions.expire(sessionId);
  },
};

export const devAdapter: PaymentsAdapter = {
  provider: 'dev',
  async createSession(input) {
    if (!devAdaptersAllowed()) throw new HttpError(503, 'payments_unavailable', 'Payments are not configured');
    return { url: `/checkout/dev?order=${input.orderId}`, sessionId: null };
  },
};

export function paymentsAdapter(): PaymentsAdapter {
  const env = serverEnv();
  if (env.paymentsMode === 'stripe') return stripeAdapter;
  if (!devAdaptersAllowed()) throw new HttpError(503, 'payments_unavailable', 'Payments are not configured');
  return devAdapter;
}
