import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, Faq, ArrowRight, ArrowUpRight } from '@/components/store/bits';
import { ProductGrid, toCardProduct } from '@/components/store/product-card';
import { CategoryTabs, FilterPanel, SortBar, ActiveChips } from '@/components/store/shop-filters';
import { parseShopFilters, toProductQuery, activeFilterCount } from '@/components/store/filters';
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
    title: cat.seoTitle || `${cat.name} for Streamers`,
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
  const cards = list.map(toCardProduct);
  const content = categoryContent(cat.slug);
  const index =
    Math.max(
      0,
      categories.findIndex((c) => c.slug === cat.slug),
    ) + 1;
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/shop' },
    { name: cat.name, path: base },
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
      <section className="relative overflow-hidden border-b border-line">
        <div className="grid-bg pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <Container className="relative pb-12 pt-10 sm:pt-14">
          <Breadcrumbs items={crumbs} />
          <div className="mt-10 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="label flex items-center gap-3">
                <span className="text-acid">[ {String(index).padStart(2, '0')} ]</span> Department · {inCategory.length} {inCategory.length === 1 ? 'product' : 'products'}
              </div>
              <h1 className="display mt-5 text-[clamp(3.8rem,12vw,10.5rem)]">
                {content.headline.map((l, i) => (
                  <span key={i} className={i === content.headline.length - 1 ? 'block text-acid' : 'block'}>
                    {l}
                  </span>
                ))}
              </h1>
              <p className="mt-6 max-w-2xl text-xl leading-snug text-bone">{cat.tagline}</p>
            </div>
            <div className="space-y-4 text-bone-2 lg:col-span-4 lg:self-end">
              {intro.map((p, i) => (
                <p key={i} className="leading-relaxed">
                  {p}
                </p>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <Container className="pt-8">
        <CategoryTabs categories={categories} f={f} counts={counts} />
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
                  title="Nothing matches that"
                  body="Loosen a filter or two to see more of this department."
                  action={
                    <ButtonLink href={base} variant="secondary">
                      Clear filters
                    </ButtonLink>
                  }
                />
              ) : (
                <EmptyState
                  title={`No ${cat.name.toLowerCase()} listed`}
                  body={
                    tools.length ? `Nothing is for sale in this department right now — but the free ${tools[0].name.toLowerCase()} works today.` : 'Nothing is for sale in this department right now.'
                  }
                  action={tools.length ? <ButtonLink href={`/tools/${tools[0].slug}`}>Open {tools[0].name}</ButtonLink> : <ButtonLink href="/shop">Browse the shop</ButtonLink>}
                />
              )}
            </div>
          </div>
        </div>

        {(tools.length > 0 || guides.length > 0) && (
          <section className="mt-28 grid gap-12 border-t border-line pt-8 lg:grid-cols-12" aria-labelledby="related-tools">
            <div className="lg:col-span-4">
              <div className="label flex items-center gap-3">
                <span className="text-acid">[ + ]</span> Make it yourself
              </div>
              <h2 id="related-tools" className="display mt-4 text-5xl sm:text-6xl">
                Free tools for
                <br />
                {cat.name.toLowerCase()}
              </h2>
            </div>
            <div className="grid gap-px border border-line bg-line sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2 lg:col-span-8">
              {tools.map((t) => (
                <Link key={t.slug} href={`/tools/${t.slug}`} className="group flex flex-col justify-between gap-8 bg-ink p-6 hover:bg-ink-2">
                  <span className="label flex items-center justify-between">
                    Free tool <ArrowUpRight className="text-mute group-hover:text-acid" />
                  </span>
                  <span>
                    <span className="display block text-3xl group-hover:text-acid">{t.name}</span>
                    <span className="mt-1 block text-sm text-mute">{t.makes}</span>
                  </span>
                </Link>
              ))}
              {guides.map((g) => (
                <Link key={g.slug} href={`/guides/${g.slug}`} className="group flex flex-col justify-between gap-8 bg-ink p-6 hover:bg-ink-2">
                  <span className="label flex items-center justify-between">
                    Guide · {g.minutes} min <ArrowRight className="text-mute group-hover:text-acid" />
                  </span>
                  <span className="text-lg font-semibold leading-snug group-hover:text-acid">{g.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {content.faq.length > 0 && (
          <section className="mt-28 grid gap-10 lg:grid-cols-12" aria-labelledby="faq-title">
            <div className="lg:col-span-4">
              <div className="label flex items-center gap-3">
                <span className="text-acid">[ ? ]</span> Questions
              </div>
              <h2 id="faq-title" className="display mt-4 text-5xl sm:text-6xl">
                Asked a lot
              </h2>
            </div>
            <Faq items={content.faq} className="lg:col-span-8" />
          </section>
        )}
      </Container>
    </>
  );
}
