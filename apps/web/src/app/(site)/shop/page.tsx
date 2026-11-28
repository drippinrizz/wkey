import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { ProductGrid, toCardProduct } from '@/components/store/product-card';
import { CategoryTabs, FilterPanel, SortBar, ActiveChips, SearchForm } from '@/components/store/shop-filters';
import { parseShopFilters, toProductQuery, activeFilterCount, shopHref } from '@/components/store/filters';
import { products, storeCategories } from '@/components/store/queries';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = parseShopFilters(await searchParams);
  const meta = pageMetadata({
    title: f.price === 'free' && activeFilterCount(f) === 1 ? 'Free Stream Overlays, Screens & Templates' : 'Shop Stream Overlays, Thumbnails, Brand Kits & Widgets',
    description:
      'Original stream overlays, Starting Soon screens, YouTube thumbnail templates, OBS widgets, brand kits and media kits for Twitch, Kick and YouTube creators. Customize free in the browser.',
    path: f.price === 'free' && activeFilterCount(f) === 1 ? '/shop?price=free' : '/shop',
  });
  // filtered and searched views are crawlable but point to the canonical listing
  if (activeFilterCount(f) > 0 && !(f.price === 'free' && activeFilterCount(f) === 1)) meta.robots = { index: false, follow: true };
  return meta;
}

export default async function ShopPage({ searchParams }: Props) {
  const sp = await searchParams;
  const categories = await storeCategories();
  const f = parseShopFilters(sp, { categories: categories.map((c) => c.slug) });
  // /shop?category=x is served canonically at /shop/x
  if (f.category) redirect(shopHref('/shop', { ...f, category: undefined }, { category: f.category }));

  const [list, all] = await Promise.all([products(toProductQuery(f)), products({ limit: 500 })]);
  const counts = new Map<string, number>();
  for (const p of all) if (p.categorySlug) counts.set(p.categorySlug, (counts.get(p.categorySlug) ?? 0) + 1);
  const cards = list.map(toCardProduct);

  return (
    <Container className="pb-8 pt-10 sm:pt-14">
      <JsonLdScript
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Shop', path: '/shop' },
          ]),
          itemListJsonLd(
            'WKeyClub shop',
            cards.slice(0, 30).map((c) => ({ name: c.name, path: `/products/${c.slug}` })),
          ),
        ]}
      />
      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="label flex items-center gap-3">
            <span className="text-acid">[ Shop ]</span> {f.price === 'free' ? 'Free downloads' : 'Every drop, every style'}
          </div>
          <h1 className="display mt-5 flex items-start gap-3 text-[clamp(4.5rem,16vw,12rem)]">
            {f.price === 'free' ? 'Free stuff' : 'The shop'}
            <span className="mt-[0.12em] font-mono text-sm tracking-normal text-acid sm:text-base">({all.length})</span>
          </h1>
        </div>
        <SearchForm base="/shop" f={f} />
      </div>

      <div className="mt-10">
        <CategoryTabs categories={categories} f={f} counts={counts} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr] lg:gap-12">
        <FilterPanel base="/shop" f={f} />
        <div className="min-w-0">
          <SortBar base="/shop" f={f} total={cards.length} />
          <div className="mt-4">
            <ActiveChips base="/shop" f={f} />
          </div>
          <div className="mt-8">
            {cards.length ? (
              <ProductGrid products={cards} className="lg:grid-cols-2 xl:grid-cols-3" />
            ) : all.length ? (
              <EmptyState
                title="Nothing matches that"
                body="Try a different style or type — or clear your filters to see the whole shop."
                action={
                  <ButtonLink href="/shop" variant="secondary">
                    Clear filters
                  </ButtonLink>
                }
              />
            ) : (
              <EmptyState
                title="The shelves are empty"
                body="Nothing is listed right now. The free tools don’t need the shop — make a thumbnail, a stream screen or an OBS widget in your browser."
                action={<ButtonLink href="/tools">Open the free tools</ButtonLink>}
              />
            )}
          </div>
        </div>
      </div>
    </Container>
  );
}
