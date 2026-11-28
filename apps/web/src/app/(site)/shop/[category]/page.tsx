import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, Faq } from '@/components/store/bits';
import { ProductGrid, toCardProduct } from '@/components/store/product-card';
import { CategoryTabs, FilterPanel, SortBar, ActiveChips } from '@/components/store/shop-filters';
import { parseShopFilters, toProductQuery, activeFilterCount, categoryLabel, CATEGORY_LINES, inSentence } from '@/components/store/filters';
import { filterByRarity } from '@/lib/rarity';
import { products, storeCategories, storeCategory } from '@/components/store/queries';
import { categoryContent } from '@/content/categories';
import { TOOL_BY_SLUG } from '@/content/tools';
import { GUIDE_BY_SLUG } from '@/content/guides';

type Props = { params: Promise<{ category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { category } = await params;
  const cat = await storeCategory(category);
  if (!cat) return { title: 'Not found', robots: { index: false } };
  const meta = pageMetadata({
    title: cat.seoTitle || `${categoryLabel(cat.slug, cat.name)} for streamers`,
    description: cat.seoDescription || cat.tagline || cat.description,
    path: `/shop/${cat.slug}`,
  });
  if (activeFilterCount(parseShopFilters(await searchParams), { ignoreCategory: true }) > 0) meta.robots = { index: false, follow: true };
  return meta;
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { category } = await params;
  const cat = await storeCategory(category);
  if (!cat) notFound();
  const categories = await storeCategories();
  const f = { ...parseShopFilters(await searchParams), category: cat.slug };
  const base = `/shop/${cat.slug}`;
  const [list, inCategory, all] = await Promise.all([products(toProductQuery(f)), products({ category: cat.slug, limit: 500 }), products({ limit: 500 })]);
  const counts = new Map<string, number>();
  for (const p of all) if (p.categorySlug) counts.set(p.categorySlug, (counts.get(p.categorySlug) ?? 0) + 1);
  const cards = filterByRarity(list, f.rarity).map(toCardProduct);
  const content = categoryContent(cat.slug);
  const name = categoryLabel(cat.slug, cat.name);
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/shop' },
    { name, path: base },
  ];
  const tools = content.tools.map((s) => TOOL_BY_SLUG[s]).filter(Boolean);
  const guides = content.guides.map((s) => GUIDE_BY_SLUG[s]).filter(Boolean);
  const intro = content.intro.length ? content.intro : [cat.description || cat.tagline].filter(Boolean);

  return (
    <>
      <JsonLdScript
        data={[
          breadcrumbJsonLd(crumbs),
          itemListJsonLd(
            cat.name,
            cards.slice(0, 30).map((c) => ({ name: c.name, path: `/products/${c.slug}` })),
          ),
        ]}
      />
      <Container className="pt-8 sm:pt-10">
        <Breadcrumbs items={crumbs} />
        <div className="mt-6 max-w-2xl">
          <h1 className="display text-[40px] sm:text-[52px]">{name}</h1>
          <p className="mt-3 text-[17px] text-bone-2">{CATEGORY_LINES[cat.slug] ?? cat.tagline}</p>
          <p className="mt-2 text-[14px] text-mute">
            {inCategory.length} {inCategory.length === 1 ? 'product' : 'products'}
          </p>
        </div>

        <div className="mt-8">
          <CategoryTabs categories={categories} f={f} counts={counts} />
        </div>
        <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr] lg:gap-12">
          <FilterPanel base={base} f={f} ignoreCategory />
          <div className="min-w-0">
            <SortBar base={base} f={f} total={cards.length} />
            <div className="mt-4">
              <ActiveChips base={base} f={f} ignoreCategory />
            </div>
            <div className="mt-8">
              {cards.length ? (
                <ProductGrid products={cards} className="lg:grid-cols-2 xl:grid-cols-3" />
              ) : inCategory.length ? (
                <EmptyState
                  title="No products match these filters"
                  body="Remove a filter to see more of this category."
                  action={
                    <ButtonLink href={base} variant="secondary">
                      Clear filters
                    </ButtonLink>
                  }
                />
              ) : (
                <EmptyState
                  title="Nothing is listed here yet"
                  body={tools.length ? `You can still make one yourself with the free ${inSentence(tools[0].name)}.` : 'Check back soon, or browse the rest of the shop.'}
                  action={tools.length ? <ButtonLink href={`/tools/${tools[0].slug}`}>Open the {inSentence(tools[0].name)}</ButtonLink> : <ButtonLink href="/shop">Browse the shop</ButtonLink>}
                />
              )}
            </div>
          </div>
        </div>

        {intro.length > 0 && (
          <section className="mt-24 grid gap-6 lg:grid-cols-12" aria-labelledby="about-title">
            <h2 id="about-title" className="display text-3xl lg:col-span-4">
              About {inSentence(name)}
            </h2>
            <div className="max-w-2xl space-y-4 text-bone-2 lg:col-span-8">
              {intro.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
        )}

        {(tools.length > 0 || guides.length > 0) && (
          <section className="mt-20 grid gap-10 lg:grid-cols-12" aria-labelledby="related-tools">
            <div className="lg:col-span-4">
              <h2 id="related-tools" className="display text-3xl">
                Free tools and setup guides
              </h2>
              <p className="mt-3 max-w-sm text-bone-2">Make your own from a blank canvas, or read how to add what you bought to OBS.</p>
            </div>
            <ul className="grid gap-x-10 sm:grid-cols-2 lg:col-span-8">
              {tools.map((t) => (
                <li key={t.slug} className="border-t border-line py-4">
                  <Link href={`/tools/${t.slug}`} className="group block">
                    <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{t.name}</span>
                    <span className="mt-1 block text-[14px] text-mute">{t.makes}</span>
                  </Link>
                </li>
              ))}
              {guides.map((g) => (
                <li key={g.slug} className="border-t border-line py-4">
                  <Link href={`/guides/${g.slug}`} className="group block">
                    <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{g.title}</span>
                    <span className="mt-1 block text-[14px] text-mute">
                      Guide for {g.app}, {g.minutes} min
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {content.faq.length > 0 && (
          <section className="mt-20 grid gap-10 lg:grid-cols-12" aria-labelledby="faq-title">
            <h2 id="faq-title" className="display text-3xl lg:col-span-4">
              Common questions
            </h2>
            <Faq items={content.faq} className="lg:col-span-8" />
          </section>
        )}
      </Container>
    </>
  );
}
