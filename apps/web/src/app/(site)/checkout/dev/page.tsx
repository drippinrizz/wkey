import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { requireUserPage } from '@/server/auth';
import { serverEnv, devAdaptersAllowed } from '@/lib/env';
import { getOrderForUser } from '@/server/commerce/orders';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { DevCheckoutActions } from '@/components/account/dev-checkout-actions';
import { orderStatusLabel } from '@/components/account/status-badge';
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
    <Container className="py-10 sm:py-14">
      <p className="mb-10 rounded-[6px] bg-ink-2 px-4 py-3 text-[14px] text-bone-2" role="note">
        <span className="font-semibold text-warn">Test checkout.</span> No card is charged and no money moves. This page is turned off in production.
      </p>

      {order.status !== 'pending' ? (
        <EmptyState
          title="This test checkout is closed"
          body={`The order status is “${orderStatusLabel(order.status).toLowerCase()}”. Start a new checkout from your cart.`}
          action={<ButtonLink href="/cart">Go to cart</ButtonLink>}
        />
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1fr_420px] lg:gap-16">
          <div className="max-w-xl">
            <h1 className="display text-[32px] sm:text-[40px]">Test payment</h1>
            <p className="mt-2 text-[14px] text-mute">
              Order <span className="font-mono text-[13px] text-bone-2">{shortId(order.id)}</span>
            </p>
            <p className="mt-5 text-[16px] text-bone-2">
              Stripe isn&apos;t set up in this environment (<code className="font-mono text-[0.9em] text-bone">STRIPE_SECRET_KEY</code> is empty), so this page stands in for
              Stripe Checkout. Paying here runs the same fulfilment code as a real Stripe webhook: the order is marked paid and the items are added to your library.
            </p>
          </div>
          <section className="rounded-[8px] bg-ink-2 p-5" aria-labelledby="summary-title">
            <h2 id="summary-title" className="text-[16px] font-semibold">
              Order summary
            </h2>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {order.items.map((i) => (
                <li key={i.productId} className="flex items-baseline justify-between gap-4 py-3 text-[14px]">
                  <span className="min-w-0 truncate">{i.name}</span>
                  <span className="shrink-0 tabular-nums text-bone-2">
                    {i.discountCents > 0 && <s className="mr-2 text-mute-2">{money(i.unitPriceCents, order.currency)}</s>}
                    {money(i.totalCents, order.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 py-4 text-[14px] tabular-nums">
              {order.discountCents > 0 && (
                <div className="flex justify-between text-bone-2">
                  <dt>
                    {order.promoCode ? (
                      <>
                        Code <span className="font-mono text-[13px]">{order.promoCode}</span>
                      </>
                    ) : (
                      'Discount'
                    )}
                  </dt>
                  <dd>−{money(order.discountCents, order.currency)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[17px] font-semibold">
                <dt>Total</dt>
                <dd>{total}</dd>
              </div>
            </dl>
            <DevCheckoutActions orderId={order.id} totalLabel={total} />
          </section>
        </div>
      )}
    </Container>
  );
}
