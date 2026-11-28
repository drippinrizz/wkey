import Link from 'next/link';
import type { Metadata } from 'next';
import { STYLES } from '@wkey/templates';
import { Container } from '@/components/ui/primitives';
import { SITE } from '@/lib/site';
import { pageMetadata, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { UtmCapture } from '@/components/store/utm-capture';
import { JsonLdScript } from '@/components/store/bits';
import { ProductCard, toCardProduct } from '@/components/store/product-card';
import { ProductImage } from '@/components/store/product-image';
import { Hero } from '@/components/store/hero';
import { MerchMarquee } from '@/components/store/merch-marquee';
import { DropClub } from '@/components/store/drop-club';
import { heroData, HERO_AI_TEMPLATE_ID } from '@/components/store/hero-data';
import { products, storeCategories } from '@/components/store/queries';
import { TOOL_BY_SLUG, FEATURED_TOOL_SLUGS } from '@/content/tools';
import type { Product } from '@/server/types';

export const metadata: Metadata = pageMetadata({
  title: `${SITE.name}: stream overlays, screens, thumbnails and brand kits`,
  absoluteTitle: true,
  description: SITE.description,
  path: '/',
});

/** Plain-language names for the shop categories (the DB names are used on the category pages). */
const CATEGORY_COPY: Record<string, { name: string; line: string }> = {
  'stream-essentials': { name: 'Overlays and stream screens', line: 'Webcam frames, full overlays, Starting Soon and BRB screens, Twitch panels.' },
  'content-creation': { name: 'Thumbnails and end cards', line: 'YouTube thumbnails, closing cards in 16:9, 9:16 and 1:1, channel banners.' },
  'creator-branding': { name: 'Brand kits', line: 'Every template in one style, sold together for less.' },
  business: { name: 'Sponsorship', line: 'Media kits, rate cards and pitch decks.' },
  widgets: { name: 'OBS widgets', line: 'Countdowns, goal bars, tickers and timers you add as a browser source.' },
};

function firstImage(list: Product[]) {
  for (const p of list) {
    const img = p.media.find((m) => m.kind === 'image');
    if (img) return img;
  }
  return null;
}

export default async function Home() {
  const [hero, featured, all, categories] = await Promise.all([heroData(), products({ featured: true, limit: 8 }), products({ limit: 500 }), storeCategories()]);
  const freeCount = all.filter((p) => p.priceCents === 0).length;
  const picks = (featured.length ? featured : all).slice(0, 8).map(toCardProduct);
  const aiProduct = all.find((p) => p.kind !== 'bundle' && p.templateIds.includes(HERO_AI_TEMPLATE_ID));

  return (
    <>
      <JsonLdScript data={[organizationJsonLd(), websiteJsonLd()]} />
      <UtmCapture />

      {hero.sets.length > 0 ? (
        <Hero
          sets={hero.sets}
          initial={hero.initial}
          ai={hero.ai}
          aiProduct={aiProduct ? { slug: aiProduct.slug, priceCents: aiProduct.priceCents } : null}
          nameFirst={hero.nameFirst}
        />
      ) : (
        <Container className="pb-16 pt-14">
          <h1 className="text-[44px] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-[60px]">Design your whole stream in one place</h1>
        </Container>
      )}

      <MerchMarquee />

      <DropClub />

      {categories.length > 0 && (
        <Container className="pb-12 pt-16">
          <h2 className="display text-3xl">Shop by what you need</h2>
          <div className="mt-6 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
            {categories.map((c) => {
              const inCat = all.filter((p) => p.categorySlug === c.slug);
              const img = firstImage(inCat.filter((p) => p.featured).concat(inCat));
              const copy = CATEGORY_COPY[c.slug] ?? { name: c.name, line: c.tagline };
              // branded tile per category (scripts/render-category-tiles.ts); product preview for custom DB categories
              const tile = CATEGORY_COPY[c.slug] ? `/previews/categories/${c.slug}.webp` : undefined;
              return (
                <Link key={c.slug} href={`/shop/${c.slug}`} className="group">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-[6px] bg-ink-2">
                    <ProductImage src={tile ?? img?.url} alt={tile ? copy.name : (img?.alt ?? copy.name)} name={copy.name} style={null} sizes="(min-width: 1024px) 20vw, 50vw" />
                  </div>
                  <h3 className="mt-3 font-semibold group-hover:underline group-hover:underline-offset-4">{copy.name}</h3>
                  <p className="mt-1 text-[14px] text-mute">{copy.line}</p>
                  {inCat.length > 0 && <p className="mt-1 text-[13px] text-mute-2">{inCat.length} products</p>}
                </Link>
              );
            })}
          </div>
        </Container>
      )}

      {picks.length > 0 && (
        <Container className="py-12">
          <div className="flex items-end justify-between gap-4">
            <h2 className="display text-3xl">Featured</h2>
            <Link href="/shop" className="text-[15px] font-medium text-bone-2 hover:text-bone">
              See all {all.length} products
            </Link>
          </div>
          <div className="mt-6 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {picks.map((p, i) => (
              <ProductCard key={p.slug} product={p} preload={i < 4} />
            ))}
          </div>
        </Container>
      )}

      <Container className="py-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="display text-3xl">Free tools</h2>
            <p className="mt-3 text-bone-2">
              Every tool works without paying. Make an account to save projects and download.{freeCount > 0 ? ` ${freeCount} templates are free to keep.` : ''}
            </p>
          </div>
          <ul className="grid gap-x-10 sm:grid-cols-2 lg:col-span-8">
            {FEATURED_TOOL_SLUGS.map((slug) => {
              const t = TOOL_BY_SLUG[slug];
              if (!t) return null;
              return (
                <li key={slug} className="border-t border-line py-4">
                  <Link href={`/tools/${t.slug}`} className="group block">
                    <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{t.name}</span>
                    <span className="mt-1 block text-[14px] text-mute">{t.makes}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </Container>

      <Container className="py-12">
        <h2 className="display text-3xl">Browse by style</h2>
        <p className="mt-3 max-w-xl text-bone-2">Each style is a full set: thumbnails, stream screens, an overlay, closing cards and more, designed to match.</p>
        <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {STYLES.map((s) => {
            // branded tile per style (scripts/render-style-tiles.ts); ProductImage falls back to the typographic poster
            return (
              <Link key={s.key} href={`/styles/${s.key}`} className="group">
                <div className="relative aspect-[16/10] overflow-hidden rounded-[6px] bg-ink-2">
                  <ProductImage src={`/previews/styles/${s.key}.webp`} alt={`${s.name} templates`} name={s.name} style={s.key} sizes="(min-width: 1024px) 20vw, 50vw" />
                </div>
                <h3 className="mt-2.5 font-semibold group-hover:underline group-hover:underline-offset-4">{s.name}</h3>
                <p className="mt-0.5 text-[14px] text-mute">{s.blurb}</p>
              </Link>
            );
          })}
        </div>
      </Container>
    </>
  );
}
