import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { ProductCard, toCardProduct } from '@/components/store/product-card';
import { Stars } from '@/components/store/reviews';
import { listMarketProducts, type MarketQuery } from '@/server/market/catalog';
import { getSellerByHandle } from '@/server/market/sellers';
import { cn } from '@/lib/cn';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = pageMetadata({
  title: 'Creator market — assets made by streamers, for streamers',
  description:
    'Overlays, emote packs, sound packs, presets and templates made by independent creators. Every purchase pays the person who made it.',
  path: '/market',
});

const SORTS = [
  { key: 'newest', label: 'Newest' },
  { key: 'top', label: 'Top selling' },
  { key: 'price-asc', label: 'Price: low to high' },
  { key: 'price-desc', label: 'Price: high to low' },
] as const;

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function marketHref(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `/market?${qs}` : '/market';
}

export default async function MarketPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.slice(0, 80);
  const kind = ['asset_pack', 'document'].includes(one(sp.kind) ?? '') ? one(sp.kind) : undefined;
  const price = one(sp.price) === 'free' ? true : undefined;
  const creator = one(sp.creator)?.slice(0, 30);
  const sort = (SORTS.map((s) => s.key) as readonly string[]).includes(one(sp.sort) ?? '') ? (one(sp.sort) as MarketQuery['sort']) : 'newest';

  const [items, seller] = await Promise.all([
    listMarketProducts({ search: q, kind, free: price, creatorHandle: creator, sort }),
    creator ? getSellerByHandle(creator) : Promise.resolve(null),
  ]);
  const current = { q, kind, price: price ? 'free' : undefined, creator, sort: sort === 'newest' ? undefined : sort };

  return (
    <Container className="pb-8 pt-10 sm:pt-14">
      <JsonLdScript
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Creator market', path: '/market' },
          ]),
          itemListJsonLd(
            'WKeyClub creator market',
            items.slice(0, 30).map((i) => ({ name: i.product.name, path: `/products/${i.product.slug}` })),
          ),
        ]}
      />
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="display text-[40px] sm:text-[52px]">{seller ? seller.storeName : 'Creator market'}</h1>
          <p className="mt-3 text-[17px] text-bone-2">
            {seller
              ? seller.bio || `Assets by @${seller.handle}.`
              : 'Assets made and sold by independent creators. Every purchase pays the person who made it, and every listing is checked before it goes live.'}
          </p>
          {seller && (
            <Link href="/market" className="mt-2 inline-block text-[14px] text-bone-2 underline decoration-line-2 underline-offset-4 hover:text-bone">
              ← All creators
            </Link>
          )}
        </div>
        <div className="flex flex-col items-start gap-3 md:items-end">
          <form action="/market" className="flex gap-2">
            {creator && <input type="hidden" name="creator" value={creator} />}
            <input
              type="search"
              name="q"
              defaultValue={q ?? ''}
              placeholder="Search the market"
              className="h-10 w-56 rounded-[6px] border border-line bg-ink-2 px-3 text-[15px] text-bone placeholder:text-mute-2 outline-none focus:border-bone-2"
            />
            <button type="submit" className="h-10 rounded-[6px] bg-ink-3 px-4 text-[14px] font-semibold text-bone hover:bg-ink-4">
              Search
            </button>
          </form>
          <ButtonLink href="/sell" variant="ghost" size="sm">
            Sell your own assets →
          </ButtonLink>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        {[
          { label: 'Everything', params: { ...current, kind: undefined, price: undefined } },
          { label: 'Asset packs', params: { ...current, kind: 'asset_pack', price: undefined } },
          { label: 'Documents', params: { ...current, kind: 'document', price: undefined } },
          { label: 'Free', params: { ...current, price: 'free' } },
        ].map((t) => {
          const active = (t.params.kind ?? '') === (kind ?? '') && (t.params.price ?? '') === (price ? 'free' : '');
          return (
            <Link
              key={t.label}
              href={marketHref(t.params)}
              className={cn(
                'inline-flex h-8 items-center rounded-[6px] px-3 text-[14px] font-medium transition-colors',
                active ? 'bg-bone text-ink' : 'bg-ink-2 text-bone-2 hover:bg-ink-3 hover:text-bone',
              )}
            >
              {t.label}
            </Link>
          );
        })}
        <div className="ml-auto flex items-center gap-1.5 text-[14px]">
          <span className="text-mute">Sort</span>
          {SORTS.map((s) => (
            <Link
              key={s.key}
              href={marketHref({ ...current, sort: s.key === 'newest' ? undefined : s.key })}
              className={cn('rounded-[4px] px-2 py-1', sort === s.key ? 'font-semibold text-bone' : 'text-bone-2 hover:text-bone')}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-8">
        {items.length ? (
          <div className="grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((i) => (
              <div key={i.product.slug} className="flex flex-col">
                <ProductCard product={toCardProduct(i.product)} />
                <div className="mt-1.5 flex items-center gap-2 text-[13px] text-mute">
                  <Link href={marketHref({ creator: i.creator.handle })} className="hover:text-bone-2 hover:underline hover:underline-offset-4">
                    by {i.creator.storeName}
                  </Link>
                  {i.rating && (
                    <span className="inline-flex items-center gap-1">
                      <Stars value={i.rating.average} />
                      <span>({i.rating.count})</span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title={q || kind || price || creator ? 'Nothing matches that' : 'The market is just opening'}
            body={
              q || kind || price || creator
                ? 'Try a different search or clear the filters.'
                : 'Creators are stocking their stores now. Want yours in here first? Open a store and list your assets — it takes a few minutes.'
            }
            action={
              q || kind || price || creator ? (
                <ButtonLink href="/market" variant="secondary">
                  Clear filters
                </ButtonLink>
              ) : (
                <ButtonLink href="/sell">Open your store</ButtonLink>
              )
            }
          />
        )}
      </div>
    </Container>
  );
}
