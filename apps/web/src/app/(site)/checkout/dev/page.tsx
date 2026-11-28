import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { requireUserPage } from '@/server/auth';
import { serverEnv, devAdaptersAllowed } from '@/lib/env';
import { getOrderForUser } from '@/server/commerce/orders';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { DevCheckoutActions } from '@/components/account/dev-checkout-actions';
import { money, shortId } from '@/components/account/format';

export const metadata: Metadata = { title: 'Test payment', robots: { index: false } };
export const dynamic = 'force-dynamic';

/**
 * Development-only payment simulator (paymentsMode=dev). Refused in production.
 * "Pay (test)" calls the same fulfillOrder() the Stripe webhook uses.
 */
export default async function DevCheckoutPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  if (serverEnv().paymentsMode !== 'dev' || !devAdaptersAllowed()) notFound();
  const { order: orderId = '' } = await searchParams;
  const user = await requireUserPage(`/checkout/dev?order=${encodeURIComponent(orderId)}`);
  const order = orderId ? await getOrderForUser(orderId, user.id) : null;
  if (!order || order.provider !== 'dev') notFound();
  if (order.status === 'fulfilled') redirect(`/checkout/success?order=${order.id}`);

  const total = money(order.totalCents, order.currency);

  return (
    <Container className="py-12 sm:py-16">
      <div
        className="mb-10 flex flex-wrap items-center justify-between gap-3 border border-warn/60 px-4 py-3 font-mono text-[12px] uppercase tracking-[0.14em] text-warn"
        style={{ backgroundImage: 'repeating-linear-gradient(-45deg, rgb(255 176 32 / 0.08) 0 12px, transparent 12px 24px)' }}
        role="note"
      >
        <span>Test payment — development simulator</span>
        <span className="text-warn/80">No card. No real money. Disabled in production.</span>
      </div>

      {order.status !== 'pending' ? (
        <EmptyState
          title={`Order ${order.status}.`}
          body="This test checkout is closed. Start a new one from your cart."
          action={<ButtonLink href="/cart">Back to cart</ButtonLink>}
        />
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1fr_420px]">
          <div>
            <div className="label">[ DEV ] Checkout · #{shortId(order.id)}</div>
            <h1 className="display mt-5 text-6xl sm:text-7xl">
              Test <span className="text-acid">payment.</span>
            </h1>
            <p className="mt-5 max-w-lg text-bone-2">
              Stripe isn&apos;t configured in this environment (no <code className="font-mono text-[0.9em] text-bone">STRIPE_SECRET_KEY</code>), so this page stands in for Stripe Checkout. Paying runs the exact fulfilment path a real webhook would.
            </p>
          </div>
          <div className="rounded-sm border border-line bg-ink-2">
            <div className="border-b border-line px-5 py-3">
              <span className="label">Order summary</span>
            </div>
            <ul className="divide-y divide-line px-5">
              {order.items.map((i) => (
                <li key={i.productId} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                  <span className="min-w-0 truncate">{i.name}</span>
                  <span className="shrink-0 font-mono text-[13px] text-bone-2">
                    {i.discountCents > 0 && <s className="mr-2 text-mute-2">{money(i.unitPriceCents, order.currency)}</s>}
                    {money(i.totalCents, order.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-line px-5 py-4 font-mono text-[13px]">
              {order.discountCents > 0 && (
                <div className="flex justify-between text-acid">
                  <dt>{order.promoCode ?? 'Discount'}</dt>
                  <dd>−{money(order.discountCents, order.currency)}</dd>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold">
                <dt>Total</dt>
                <dd>{total}</dd>
              </div>
            </dl>
            <div className="border-t border-line p-5">
              <DevCheckoutActions orderId={order.id} totalLabel={total} />
            </div>
          </div>
        </div>
      )}
    </Container>
  );
}
