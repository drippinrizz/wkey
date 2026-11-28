import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { ProductGrid, toCardProduct } from '@/components/store/product-card';
import { CategoryTabs, FilterPanel, SortBar, ActiveChips, SearchForm } from '@/components/store/shop-filters';
import { parseShopFilters, toProductQuery, activeFilterCount, shopHref } from '@/components/store/filters';
import { filterByRarity } from '@/lib/rarity';
import { products, storeCategories } from '@/components/store/queries';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = parseShopFilters(await searchParams);
  const meta = pageMetadata({
    title: f.price === 'free' && activeFilterCount(f) === 1 ? 'Free stream overlays, screens and templates' : 'Shop stream overlays, thumbnails, brand kits and widgets',
    description:
      'Stream overlays, Starting Soon screens, YouTube thumbnail templates, OBS widgets, brand kits and media kits for Twitch, Kick and YouTube. Edit any of them free in your browser before you buy.',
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
  const cards = filterByRarity(list, f.rarity).map(toCardProduct);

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
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="display text-[40px] sm:text-[52px]">{f.price === 'free' ? 'Free templates' : 'Shop'}</h1>
          <p className="mt-3 text-[17px] text-bone-2">
            {f.price === 'free'
              ? 'Templates you can download and keep for free, with no watermark. Sign in to save them to your library.'
              : `${all.length} templates, packs and kits for Twitch, YouTube and Kick. You can try any template in the editor before you buy.`}
          </p>
        </div>
        <SearchForm base="/shop" f={f} />
      </div>

      <div className="mt-8">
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
                title="No products match these filters"
                body="Remove a filter, or clear them all to see the whole shop."
                action={
                  <ButtonLink href="/shop" variant="secondary">
                    Clear filters
                  </ButtonLink>
                }
              />
            ) : (
              <EmptyState
                title="Nothing is listed yet"
                body="The free tools still work. Make a thumbnail, a stream screen or an OBS widget in your browser."
                action={<ButtonLink href="/tools">Open the free tools</ButtonLink>}
              />
            )}
          </div>
        </div>
      </div>
    </Container>
  );
}
