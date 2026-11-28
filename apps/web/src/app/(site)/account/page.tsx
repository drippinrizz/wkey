import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { getProfile } from '@/server/commerce/account';
import { listOrdersForUser, type OrderView } from '@/server/commerce/orders';
import { Container, EmptyState, Eyebrow, Panel } from '@/components/ui/primitives';
import { Button, ButtonLink } from '@/components/ui/button';
import { ProfileForm } from '@/components/account/profile-form';
import { OrderStatusBadge } from '@/components/account/status-badge';
import { formatDate, money, shortId } from '@/components/account/format';

export const metadata: Metadata = { title: 'Account', robots: { index: false } };
export const dynamic = 'force-dynamic';

function OrderCard({ o }: { o: OrderView }) {
  const free = o.totalCents === 0 && o.subtotalCents === 0;
  return (
    <li className="rounded-sm border border-line bg-ink-2">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-mono text-[12px] tracking-[0.1em] text-bone">#{shortId(o.id)}</span>
          <span className="label">{formatDate(o.createdAt, true)}</span>
          <span className="label text-mute-2">{free ? 'Free claim' : o.provider === 'dev' ? 'Test payment' : 'Card'}</span>
        </div>
        <OrderStatusBadge status={o.status} />
      </div>
      <ul className="divide-y divide-line px-4">
        {o.items.map((i) => (
          <li key={i.productId} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
            <Link href={`/products/${i.slug}`} className="min-w-0 truncate text-bone-2 hover:text-acid">
              {i.name}
            </Link>
            <span className="shrink-0 font-mono text-[13px] text-bone-2">
              {i.discountCents > 0 && <s className="mr-2 text-mute-2">{money(i.unitPriceCents, o.currency)}</s>}
              {i.totalCents === 0 ? 'Free' : money(i.totalCents, o.currency)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
        <div className="label">
          {o.discountCents > 0 ? (
            <>
              {o.promoCode ? <span className="text-acid">{o.promoCode}</span> : 'Discount'} −{money(o.discountCents, o.currency)}
            </>
          ) : o.status === 'refunded' && o.refundedAt ? (
            <>Refunded {formatDate(o.refundedAt)} — access removed</>
          ) : (
            <span className="text-mute-2">{o.items.length} item{o.items.length === 1 ? '' : 's'}</span>
          )}
        </div>
        <div className="flex items-center gap-4">
          {o.status === 'pending' && o.provider === 'dev' && (
            <Link href={`/checkout/dev?order=${o.id}`} className="font-mono text-[11px] uppercase tracking-[0.14em] text-warn hover:text-acid">
              Finish payment →
            </Link>
          )}
          {o.status === 'fulfilled' && (
            <Link href={`/checkout/success?order=${o.id}`} className="font-mono text-[11px] uppercase tracking-[0.14em] text-mute hover:text-acid">
              Receipt →
            </Link>
          )}
          <span className="font-mono text-base font-bold text-bone">{free ? 'Free' : money(o.totalCents, o.currency)}</span>
        </div>
      </div>
    </li>
  );
}

export default async function AccountPage() {
  const user = await requireUserPage('/account');
  const [profile, orders] = await Promise.all([getProfile(user.id), listOrdersForUser(user.id)]);
  const spent = orders.filter((o) => o.status === 'fulfilled').reduce((a, o) => a + o.totalCents, 0);

  return (
    <Container className="py-12 sm:py-16">
      <header className="flex flex-col gap-6 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
        <div>
          <Eyebrow index="ACC">Member since {formatDate(profile?.createdAt ?? new Date())}</Eyebrow>
          <h1 className="display mt-5 text-6xl sm:text-8xl">Account</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/library" variant="bone">
            Go to library
          </ButtonLink>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="secondary">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[380px_1fr] lg:gap-14">
        <aside className="flex flex-col gap-6">
          <Panel className="p-5 sm:p-6">
            <div className="label mb-5">[ 01 ] Profile</div>
            <ProfileForm email={profile?.email ?? user.email} displayName={profile?.displayName ?? null} marketingOptIn={profile?.marketingOptIn ?? false} />
          </Panel>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line">
            <div className="bg-ink-2 p-4">
              <dt className="label">Orders</dt>
              <dd className="display mt-3 text-4xl">{String(orders.filter((o) => o.status === 'fulfilled').length).padStart(2, '0')}</dd>
            </div>
            <div className="bg-ink-2 p-4">
              <dt className="label">Spent</dt>
              <dd className="display mt-3 text-4xl">{money(spent)}</dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-mute">
            Purchases are licensed to this account and never expire. Usage rights for each product are on the{' '}
            <Link href="/licensing" className="text-bone-2 underline underline-offset-4 hover:text-acid">
              licensing page
            </Link>
            .
          </p>
        </aside>

        <section aria-labelledby="orders-title">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="label">[ 02 ] History</div>
              <h2 id="orders-title" className="display mt-3 text-4xl sm:text-5xl">
                Orders
              </h2>
            </div>
          </div>
          {orders.length ? (
            <ul className="mt-6 flex flex-col gap-4">
              {orders.map((o) => (
                <OrderCard key={o.id} o={o} />
              ))}
            </ul>
          ) : (
            <div className="mt-6">
              <EmptyState
                title="No orders yet."
                body="Claims and purchases show up here with receipts. The free tools need no order at all."
                action={
                  <div className="flex flex-wrap justify-center gap-3">
                    <ButtonLink href="/shop">Browse the shop</ButtonLink>
                    <ButtonLink href="/tools" variant="secondary">
                      Free tools
                    </ButtonLink>
                  </div>
                }
              />
            </div>
          )}
        </section>
      </div>
    </Container>
  );
}
