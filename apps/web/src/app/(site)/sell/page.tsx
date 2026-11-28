import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, Badge, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { requireUserPage } from '@/server/auth';
import { getSeller } from '@/server/market/sellers';
import { listListings, type Listing } from '@/server/market/listings';
import { earningsSummary } from '@/server/market/earnings';
import { OpenStoreForm } from '@/components/market/open-store';
import { EarningsPanel, type EarningsView } from '@/components/market/earnings-panel';
import { formatPrice } from '@/lib/site';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Sell your assets',
  description: 'Open a store on the WKeyClub creator market: sell overlays, emotes, sound packs and templates you made. You keep 90% of every sale.',
  path: '/sell',
});
export const dynamic = 'force-dynamic';

const STATUS_BADGE: Record<Listing['reviewStatus'], { label: string; tone: 'default' | 'acid' | 'outline' }> = {
  draft: { label: 'Draft', tone: 'outline' },
  pending_review: { label: 'In review', tone: 'default' },
  approved: { label: 'Live', tone: 'acid' },
  rejected: { label: 'Not approved', tone: 'outline' },
  delisted: { label: 'Delisted', tone: 'outline' },
};

export default async function SellPage() {
  const user = await requireUserPage('/sell');
  const seller = await getSeller(user.id);

  if (!seller) {
    return (
      <Container className="max-w-3xl pb-16 pt-10 sm:pt-14">
        <h1 className="display text-[40px] sm:text-[52px]">Sell what you make</h1>
        <p className="mt-3 max-w-xl text-[17px] text-bone-2">
          Overlays, emote packs, sound packs, presets, guides — if you made it, you can sell it here. You keep 90% of every sale, we handle
          checkout, delivery and refunds, and every listing is reviewed before it goes live.
        </p>
        <div className="mt-8">
          <OpenStoreForm />
        </div>
      </Container>
    );
  }

  if (seller.status !== 'active') {
    return (
      <Container className="max-w-3xl pb-16 pt-10 sm:pt-14">
        <h1 className="display text-[40px] sm:text-[52px]">{seller.storeName}</h1>
        <p className="mt-2 text-[15px] text-mute">@{seller.handle}</p>
        <div className="mt-8 max-w-xl">
          {seller.status === 'pending' && (
            <EmptyState
              title="Your application is being reviewed"
              body="Our AI moderator has passed it to a human for a closer look. You’ll be able to create listings as soon as it’s approved — usually within a day."
            />
          )}
          {seller.status === 'rejected' && (
            <>
              <EmptyState
                title="Your application wasn’t approved"
                body="Update your store name, handle or bio below and it will be reviewed again automatically."
              />
              <div className="mt-6">
                <OpenStoreForm reapply initial={{ handle: seller.handle, storeName: seller.storeName, bio: seller.bio, payoutEmail: seller.payoutEmail }} />
              </div>
            </>
          )}
          {seller.status === 'suspended' && (
            <EmptyState title="Your store is suspended" body="Your listings are offline and new ones can’t be created. Contact support if you think this is a mistake." />
          )}
        </div>
      </Container>
    );
  }

  const [listings, earnings] = await Promise.all([listListings(user.id), earningsSummary(user.id)]);
  const earningsView: EarningsView = {
    ...earnings,
    recent: earnings.recent.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    payouts: earnings.payouts.map((p) => ({ id: p.id, amountCents: p.amountCents, status: p.status, requestedAt: p.requestedAt.toISOString(), note: p.note })),
  };

  return (
    <Container className="pb-16 pt-10 sm:pt-14">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="display text-[40px] sm:text-[52px]">{seller.storeName}</h1>
          <p className="mt-2 text-[15px] text-mute">
            @{seller.handle} ·{' '}
            <Link href={`/market?creator=${seller.handle}`} className="underline decoration-line-2 underline-offset-4 hover:text-bone-2">
              see your public store
            </Link>
          </p>
        </div>
        <ButtonLink href="/sell/new">New listing</ButtonLink>
      </div>

      <section className="mt-10" aria-labelledby="earnings-title">
        <h2 id="earnings-title" className="display text-2xl">
          Earnings
        </h2>
        <div className="mt-4">
          <EarningsPanel earnings={earningsView} />
        </div>
      </section>

      <section className="mt-12" aria-labelledby="listings-title">
        <h2 id="listings-title" className="display text-2xl">
          Listings
        </h2>
        {listings.length ? (
          <ul className="mt-4 max-w-3xl border-t border-line">
            {listings.map((l) => {
              const badge = STATUS_BADGE[l.reviewStatus];
              return (
                <li key={l.product.id} className="border-b border-line">
                  <Link href={`/sell/${l.product.id}`} className="group flex items-center gap-4 py-3.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-bone group-hover:underline group-hover:underline-offset-4">{l.product.name}</span>
                      <span className="mt-0.5 block text-[13px] text-mute">
                        {l.files.length} file{l.files.length === 1 ? '' : 's'} · {l.salesCount} sale{l.salesCount === 1 ? '' : 's'}
                        {l.reviewStatus === 'rejected' && l.rejectionReason ? ` · ${l.rejectionReason}` : ''}
                      </span>
                    </span>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                    <span className="w-20 text-right text-[14px] tabular-nums text-bone-2">
                      {l.product.priceCents === 0 ? 'Free' : formatPrice(l.product.priceCents, l.product.currency)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-4 max-w-xl">
            <EmptyState
              title="No listings yet"
              body="Package something you already made — an overlay set, an emote pack, a preset collection — and put it up for review."
              action={<ButtonLink href="/sell/new">Create your first listing</ButtonLink>}
            />
          </div>
        )}
      </section>
    </Container>
  );
}
