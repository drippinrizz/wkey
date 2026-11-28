import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { getOrderForUser } from '@/server/commerce/orders';
import { unlocksForProducts } from '@/server/commerce/library';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { OrderStatusPoller } from '@/components/account/order-status-poller';
import { OrderStatusBadge } from '@/components/account/status-badge';
import { OwnedProductCard, TemplateTile } from '@/components/account/library-blocks';
import { formatDate, money, shortId } from '@/components/account/format';

export const metadata: Metadata = { title: 'Order status', robots: { index: false } };
export const dynamic = 'force-dynamic';

const COPY: Record<string, { title: string; body: string }> = {
  fulfilled: {
    title: 'Your order is complete',
    body: 'Everything in this order is now in your library. Templates open in the editor with your brand vault details already filled in.',
  },
  pending: {
    title: 'Confirming your payment',
    body: 'We’re waiting for the payment processor to confirm your payment. This usually takes a few seconds.',
  },
  paid: { title: 'Payment confirmed', body: 'We’re adding the items to your library now.' },
  failed: { title: 'Payment failed', body: 'You weren’t charged. Your cart is still saved, so you can try again or use a different card.' },
  expired: { title: 'Checkout expired', body: 'The checkout closed before the payment went through. You weren’t charged and your cart is still saved.' },
  refunded: { title: 'Order refunded', body: 'This order was refunded and its items were removed from your library.' },
};

export default async function CheckoutSuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: orderId = '' } = await searchParams;
  const user = await requireUserPage(`/checkout/success?order=${encodeURIComponent(orderId)}`);
  const order = orderId ? await getOrderForUser(orderId, user.id) : null;

  if (!order) {
    return (
      <Container className="py-14">
        <EmptyState
          title="Order not found"
          body="This link doesn’t match an order on your account. If you just paid, you may have signed in with a different email. Your order history lists every order on this account."
          action={<ButtonLink href="/account">See order history</ButtonLink>}
        />
      </Container>
    );
  }

  const copy = COPY[order.status] ?? COPY.pending;
  const unlocks = order.status === 'fulfilled' ? await unlocksForProducts(order.items.map((i) => i.productId)) : null;
  const premiumTemplates = unlocks?.templates ?? [];

  return (
    <Container className="py-10 sm:py-14">
      <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
        <div className="max-w-xl">
          <h1 className="display text-[32px] sm:text-[40px]">{copy.title}</h1>
          <p className="mt-4 text-[16px] text-bone-2">{copy.body}</p>
          <div className="mt-4">
            <OrderStatusPoller orderId={order.id} status={order.status} />
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            {order.status === 'fulfilled' ? (
              <>
                <ButtonLink href="/library" size="lg">
                  Go to your library
                </ButtonLink>
                <ButtonLink href="/shop" size="lg" variant="secondary">
                  Keep shopping
                </ButtonLink>
              </>
            ) : order.status === 'failed' || order.status === 'expired' ? (
              <ButtonLink href="/cart" size="lg">
                Go to cart
              </ButtonLink>
            ) : order.provider === 'dev' && order.status === 'pending' ? (
              <ButtonLink href={`/checkout/dev?order=${order.id}`} size="lg">
                Finish test payment
              </ButtonLink>
            ) : (
              <ButtonLink href="/library" size="lg" variant="secondary">
                Go to your library
              </ButtonLink>
            )}
          </div>
        </div>

        <aside className="self-start rounded-[8px] bg-ink-2 p-5" aria-label="Order summary">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold">
                Order <span className="font-mono text-[14px] font-medium">{shortId(order.id)}</span>
              </h2>
              <p className="mt-0.5 text-[13px] text-mute">{formatDate(order.createdAt, true)}</p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {order.items.map((i) => (
              <li key={i.productId} className="flex items-baseline justify-between gap-4 py-2.5 text-[14px]">
                <span className="min-w-0 truncate text-bone-2">{i.name}</span>
                <span className="shrink-0 tabular-nums">{i.totalCents === 0 ? 'Free' : money(i.totalCents, order.currency)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1.5 pt-3 text-[14px] tabular-nums">
            {order.discountCents > 0 && (
              <>
                <div className="flex justify-between text-mute">
                  <dt>Subtotal</dt>
                  <dd>{money(order.subtotalCents, order.currency)}</dd>
                </div>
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
              </>
            )}
            <div className="flex justify-between text-[16px] font-semibold text-bone">
              <dt>Total</dt>
              <dd>{order.totalCents === 0 ? 'Free' : money(order.totalCents, order.currency)}</dd>
            </div>
          </dl>
        </aside>
      </div>

      {unlocks && (
        <>
          {premiumTemplates.length > 0 && (
            <section className="mt-16" aria-labelledby="unlocked-templates">
              <h2 id="unlocked-templates" className="display text-2xl">
                Templates you can customize now
              </h2>
              <p className="mt-1.5 text-[14px] text-mute">Open one to edit it in your browser. Exports have no watermark.</p>
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-5">
                {premiumTemplates.map((t) => (
                  <TemplateTile key={t.id} t={t} />
                ))}
              </div>
            </section>
          )}
          <section className="mt-16" aria-labelledby="unlocked-products">
            <h2 id="unlocked-products" className="display text-2xl">
              In this order
            </h2>
            <p className="mt-1.5 text-[14px] text-mute">
              Download links are private and are made fresh each time you open your{' '}
              <Link href="/library" className="text-bone-2 underline underline-offset-4 hover:text-bone">
                library
              </Link>
              .
            </p>
            <div className="mt-6 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {unlocks.items.map((it) => (
                <OwnedProductCard key={it.product.id} item={it} />
              ))}
            </div>
          </section>
        </>
      )}
    </Container>
  );
}
