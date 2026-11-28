import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { getOrderForUser } from '@/server/commerce/orders';
import { unlocksForProducts } from '@/server/commerce/library';
import { Container, EmptyState, Eyebrow } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { OrderStatusPoller } from '@/components/account/order-status-poller';
import { OrderStatusBadge } from '@/components/account/status-badge';
import { OwnedProductCard, TemplateTile } from '@/components/account/library-blocks';
import { formatDate, money, shortId } from '@/components/account/format';

export const metadata: Metadata = { title: 'Order complete', robots: { index: false } };
export const dynamic = 'force-dynamic';

const HEADLINES: Record<string, { pre: string; accent: string; body: string }> = {
  fulfilled: { pre: 'Unlocked.', accent: 'Go make something.', body: 'Everything below is in your library for good. Open a template in the studio — your Brand Vault fills it in automatically.' },
  pending: { pre: 'Almost', accent: 'there.', body: 'Your payment went through on the checkout page. We’re waiting for the processor to confirm it — this usually takes a few seconds.' },
  paid: { pre: 'Almost', accent: 'there.', body: 'Payment confirmed. Unlocking your items now…' },
  failed: { pre: 'Payment', accent: 'failed.', body: 'Nothing was charged. Your cart is still saved — try again or use a different payment method.' },
  expired: { pre: 'Checkout', accent: 'closed.', body: 'This checkout expired before payment finished. Nothing was charged; your cart is still saved.' },
  refunded: { pre: 'Order', accent: 'refunded.', body: 'This order was refunded and its items were removed from your library.' },
};

export default async function CheckoutSuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: orderId = '' } = await searchParams;
  const user = await requireUserPage(`/checkout/success?order=${encodeURIComponent(orderId)}`);
  const order = orderId ? await getOrderForUser(orderId, user.id) : null;

  if (!order) {
    return (
      <Container className="py-20">
        <EmptyState
          title="Order not found."
          body="This link doesn’t match an order on your account. If you just paid, it may belong to another sign-in — check your email address, or see your order history."
          action={<ButtonLink href="/account">Order history</ButtonLink>}
        />
      </Container>
    );
  }

  const copy = HEADLINES[order.status] ?? HEADLINES.pending;
  const unlocks = order.status === 'fulfilled' ? await unlocksForProducts(order.items.map((i) => i.productId)) : null;
  const premiumTemplates = unlocks?.templates ?? [];

  return (
    <Container className="py-12 sm:py-16">
      <div className="grid gap-10 border-b border-line pb-12 lg:grid-cols-[1fr_400px] lg:items-end">
        <div>
          <Eyebrow index={shortId(order.id)}>
            Order · {formatDate(order.createdAt, true)}
          </Eyebrow>
          <h1 className="display mt-5 text-6xl sm:text-8xl">
            {copy.pre} <span className={order.status === 'fulfilled' ? 'text-acid' : order.status === 'failed' ? 'text-danger' : 'text-bone-2'}>{copy.accent}</span>
          </h1>
          <p className="mt-5 max-w-xl text-bone-2">{copy.body}</p>
          <div className="mt-6">
            <OrderStatusPoller orderId={order.id} status={order.status} />
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            {order.status === 'fulfilled' ? (
              <>
                <ButtonLink href="/library" size="lg">
                  Open library
                </ButtonLink>
                <ButtonLink href="/shop" size="lg" variant="secondary">
                  Keep browsing
                </ButtonLink>
              </>
            ) : order.status === 'failed' || order.status === 'expired' ? (
              <ButtonLink href="/cart" size="lg">
                Back to cart
              </ButtonLink>
            ) : order.provider === 'dev' && order.status === 'pending' ? (
              <ButtonLink href={`/checkout/dev?order=${order.id}`} size="lg">
                Finish test payment
              </ButtonLink>
            ) : (
              <ButtonLink href="/library" size="lg" variant="secondary">
                Go to library
              </ButtonLink>
            )}
          </div>
        </div>

        <aside className="rounded-sm border border-line bg-ink-2" aria-label="Order summary">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="label">Summary</span>
            <OrderStatusBadge status={order.status} />
          </div>
          <ul className="divide-y divide-line px-4">
            {order.items.map((i) => (
              <li key={i.productId} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                <span className="min-w-0 truncate text-bone-2">{i.name}</span>
                <span className="shrink-0 font-mono text-[13px]">{i.totalCents === 0 ? 'Free' : money(i.totalCents, order.currency)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1.5 border-t border-line px-4 py-3 font-mono text-[13px]">
            {order.discountCents > 0 && (
              <>
                <div className="flex justify-between text-mute">
                  <dt>Subtotal</dt>
                  <dd>{money(order.subtotalCents, order.currency)}</dd>
                </div>
                <div className="flex justify-between text-acid">
                  <dt>{order.promoCode ?? 'Discount'}</dt>
                  <dd>−{money(order.discountCents, order.currency)}</dd>
                </div>
              </>
            )}
            <div className="flex justify-between text-base font-bold text-bone">
              <dt>Total</dt>
              <dd>{order.totalCents === 0 ? 'Free' : money(order.totalCents, order.currency)}</dd>
            </div>
          </dl>
        </aside>
      </div>

      {unlocks && (
        <>
          {premiumTemplates.length > 0 && (
            <section className="mt-14" aria-labelledby="unlocked-templates">
              <Eyebrow index="01">Open in studio</Eyebrow>
              <h2 id="unlocked-templates" className="display mt-3 text-4xl sm:text-5xl">
                Templates unlocked
              </h2>
              <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                {premiumTemplates.map((t) => (
                  <TemplateTile key={t.id} t={t} />
                ))}
              </div>
            </section>
          )}
          <section className="mt-14" aria-labelledby="unlocked-products">
            <Eyebrow index={premiumTemplates.length ? '02' : '01'}>Downloads & items</Eyebrow>
            <h2 id="unlocked-products" className="display mt-3 text-4xl sm:text-5xl">
              In this order
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {unlocks.items.map((it) => (
                <OwnedProductCard key={it.product.id} item={it} />
              ))}
            </div>
            <p className="mt-6 text-sm text-mute">
              Download links are private and refresh every time you open your{' '}
              <Link href="/library" className="text-bone-2 underline underline-offset-4 hover:text-acid">
                library
              </Link>
              .
            </p>
          </section>
        </>
      )}
    </Container>
  );
}
