import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { getProfile } from '@/server/commerce/account';
import { listOrdersForUser, type OrderView } from '@/server/commerce/orders';
import { getBalance } from '@/server/credits';
import { Container, EmptyState } from '@/components/ui/primitives';
import { Button, ButtonLink, buttonClass } from '@/components/ui/button';
import { ProfileForm } from '@/components/account/profile-form';
import { OrderStatusBadge } from '@/components/account/status-badge';
import { formatDate, money, shortId } from '@/components/account/format';

export const metadata: Metadata = { title: 'Account', robots: { index: false } };
export const dynamic = 'force-dynamic';

function paymentLabel(o: OrderView) {
  if (o.totalCents === 0 && o.subtotalCents === 0) return 'Free claim';
  return o.provider === 'dev' ? 'Test payment' : 'Card';
}

function OrderCard({ o }: { o: OrderView }) {
  const free = o.totalCents === 0 && o.subtotalCents === 0;
  return (
    <li className="rounded-[8px] bg-ink-2 px-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3 py-4">
        <div>
          <div className="text-[15px] font-semibold">
            Order <span className="font-mono text-[14px] font-medium">{shortId(o.id)}</span>
          </div>
          <div className="mt-0.5 text-[13px] text-mute">
            {formatDate(o.createdAt, true)}, {paymentLabel(o).toLowerCase()}
          </div>
        </div>
        <OrderStatusBadge status={o.status} />
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {o.items.map((i) => (
          <li key={i.productId} className="flex items-baseline justify-between gap-4 py-2.5 text-[14px]">
            <Link href={`/products/${i.slug}`} className="min-w-0 truncate text-bone-2 hover:text-bone hover:underline hover:underline-offset-4">
              {i.name}
            </Link>
            <span className="shrink-0 tabular-nums text-bone-2">
              {i.discountCents > 0 && <s className="mr-2 text-mute-2">{money(i.unitPriceCents, o.currency)}</s>}
              {i.totalCents === 0 ? 'Free' : money(i.totalCents, o.currency)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
        <div className="text-[13px] text-mute">
          {o.discountCents > 0 ? (
            <>
              {o.promoCode ? <span className="font-mono text-[12px] text-bone-2">{o.promoCode}</span> : 'Discount'}: −{money(o.discountCents, o.currency)}
            </>
          ) : o.status === 'refunded' && o.refundedAt ? (
            <>Refunded {formatDate(o.refundedAt)}. These items were removed from your library.</>
          ) : (
            <>
              {o.items.length} item{o.items.length === 1 ? '' : 's'}
            </>
          )}
        </div>
        <div className="flex items-center gap-4">
          {o.status === 'pending' && o.provider === 'dev' && (
            <Link href={`/checkout/dev?order=${o.id}`} className={buttonClass('secondary', 'sm')}>
              Finish payment
            </Link>
          )}
          {o.status === 'fulfilled' && (
            <Link href={`/checkout/success?order=${o.id}`} className="text-[14px] font-medium text-bone-2 hover:text-bone hover:underline hover:underline-offset-4">
              View receipt
            </Link>
          )}
          <span className="text-[15px] font-semibold tabular-nums">{free ? 'Free' : money(o.totalCents, o.currency)}</span>
        </div>
      </div>
    </li>
  );
}

export default async function AccountPage() {
  const user = await requireUserPage('/account');
  const [profile, orders, credits] = await Promise.all([getProfile(user.id), listOrdersForUser(user.id), getBalance(user.id)]);
  const completed = orders.filter((o) => o.status === 'fulfilled');
  const spent = completed.reduce((a, o) => a + o.totalCents, 0);
  const email = profile?.email ?? user.email;

  return (
    <Container className="py-10 sm:py-14">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="display text-[32px] sm:text-[40px]">Account</h1>
          <p className="mt-3 text-[16px] text-bone-2">
            {email ? <>Signed in as {email}. </> : null}
            Member since {formatDate(profile?.createdAt ?? new Date())}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/credits" variant="secondary">
            AI credits: {credits.toLocaleString('en-US')}
          </ButtonLink>
          <ButtonLink href="/library" variant="secondary">
            Go to your library
          </ButtonLink>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      <div className="mt-12 grid gap-12 lg:grid-cols-[360px_1fr] lg:gap-16">
        <section aria-labelledby="profile-title">
          <h2 id="profile-title" className="display text-2xl">
            Profile
          </h2>
          <div className="mt-5">
            <ProfileForm email={email} displayName={profile?.displayName ?? null} marketingOptIn={profile?.marketingOptIn ?? false} />
          </div>
          <p className="mt-8 text-[14px] text-mute">
            Purchases are licensed to this account and don&apos;t expire. What you can do with each product is on the{' '}
            <Link href="/licensing" className="text-bone-2 underline underline-offset-4 hover:text-bone">
              license page
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="orders-title">
          <h2 id="orders-title" className="display text-2xl">
            Orders
          </h2>
          {completed.length > 0 && (
            <p className="mt-1.5 text-[14px] text-mute">
              {completed.length} completed order{completed.length === 1 ? '' : 's'}, {money(spent)} in total.
            </p>
          )}
          {orders.length ? (
            <ul className="mt-5 flex flex-col gap-4">
              {orders.map((o) => (
                <OrderCard key={o.id} o={o} />
              ))}
            </ul>
          ) : (
            <div className="mt-5">
              <EmptyState
                title="No orders yet"
                body="Free claims and purchases show up here with a receipt. You don't need an order to use the tools."
                action={
                  <div className="mt-2 flex flex-wrap gap-3">
                    <ButtonLink href="/shop" variant="secondary">
                      Browse the shop
                    </ButtonLink>
                    <ButtonLink href="/tools" variant="ghost">
                      Open the tools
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
