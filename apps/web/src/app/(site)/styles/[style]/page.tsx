import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { STYLES, STYLE_MAP, type StyleKey } from '@wkey/templates';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, ArrowRight } from '@/components/store/bits';
import { ProductGrid, toCardProduct } from '@/components/store/product-card';
import { TemplateCard } from '@/components/store/template-card';
import { posterPalette } from '@/components/store/palette';
import { products, templates } from '@/components/store/queries';
import { STYLE_COPY } from '@/content/styles';

type Props = { params: Promise<{ style: string }> };

export function generateStaticParams() {
  return STYLES.map((s) => ({ style: s.key }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = STYLE_MAP[(await params).style as StyleKey];
  if (!s) return {};
  return pageMetadata({
    title: `${s.name} Style — Stream Overlays, Thumbnails & Brand Kits`,
    description: `${s.blurb} ${STYLE_COPY[s.key]?.intro ?? ''} Original ${s.name.toLowerCase()} overlays, stream screens, thumbnails and widgets for Twitch, Kick and YouTube.`,
    path: `/styles/${s.key}`,
  });
}

export default async function StylePage({ params }: Props) {
  const s = STYLE_MAP[(await params).style as StyleKey];
  if (!s) notFound();
  const copy = STYLE_COPY[s.key];
  const [list, tpls] = await Promise.all([products({ style: s.key }), templates({ style: s.key })]);
  const pal = posterPalette(s.swatch);
  const i = STYLES.findIndex((x) => x.key === s.key);
  const next = STYLES[(i + 1) % STYLES.length];
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Styles', path: '/styles' },
    { name: s.name, path: `/styles/${s.key}` },
  ];

  return (
    <>
      <JsonLdScript
        data={[
          breadcrumbJsonLd(crumbs),
          itemListJsonLd(
            `${s.name} style`,
            list.map((p) => ({ name: p.name, path: `/products/${p.slug}` })),
          ),
        ]}
      />
      <section className="relative overflow-hidden border-b border-line" style={{ background: pal.bg, color: pal.ink }}>
        <Container className="relative pb-14 pt-10 sm:pt-14">
          <Breadcrumbs items={crumbs} inherit />
          <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em]" style={{ color: pal.muted }}>
                [ Style {String(i + 1).padStart(2, '0')} / 10 ] · {list.length} products · {tpls.length} templates
              </div>
              <h1 className="display mt-5 text-[clamp(4rem,13vw,11rem)]">
                {s.name.split(' ').map((w, j, arr) => (
                  <span key={j} className="block" style={j === arr.length - 1 ? { color: pal.accent } : undefined}>
                    {w}
                  </span>
                ))}
              </h1>
            </div>
            <div className="lg:col-span-4">
              <p className="text-lg leading-relaxed">{copy?.intro ?? s.blurb}</p>
              <div className="mt-6 flex h-3 gap-1.5" aria-hidden>
                {s.swatch.map((c) => (
                  <span key={c} className="flex-1" style={{ background: c, outline: `1px solid ${pal.muted}` }} />
                ))}
              </div>
              <div className="mt-2 flex justify-between font-mono text-[11px] uppercase tracking-[0.1em]" style={{ color: pal.muted }}>
                {s.swatch.map((c) => (
                  <span key={c}>{c}</span>
                ))}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container>
        {copy && (
          <dl className="mt-14 grid gap-px border border-line bg-line sm:grid-cols-2">
            <div className="bg-ink p-6">
              <dt className="label">Best for</dt>
              <dd className="mt-3 text-bone">{copy.bestFor.join(' · ')}</dd>
            </div>
            <div className="bg-ink p-6">
              <dt className="label">Type</dt>
              <dd className="mt-3 text-bone">{copy.fonts}</dd>
            </div>
          </dl>
        )}

        <section className="mt-20" aria-labelledby="sp-title">
          <div className="label flex items-center gap-3 border-t border-line pt-6">
            <span className="text-acid">[ 01 ]</span> Shop the style
          </div>
          <h2 id="sp-title" className="display mt-4 text-5xl sm:text-6xl">
            {s.name} packs
          </h2>
          <div className="mt-10">
            {list.length ? (
              <ProductGrid products={list.map(toCardProduct)} />
            ) : (
              <EmptyState
                title={`No ${s.name.toLowerCase()} packs listed`}
                body="Browse the whole shop, or start from a template in this style below."
                action={
                  <ButtonLink href="/shop" variant="secondary">
                    Browse the shop
                  </ButtonLink>
                }
              />
            )}
          </div>
        </section>

        {tpls.length > 0 && (
          <section className="mt-24" aria-labelledby="st-title">
            <div className="label flex items-center gap-3 border-t border-line pt-6">
              <span className="text-acid">[ 02 ]</span> Templates in this style
            </div>
            <h2 id="st-title" className="display mt-4 text-5xl sm:text-6xl">
              Open one free
            </h2>
            <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {tpls.slice(0, 9).map((t, j) => (
                <TemplateCard key={t.id} t={t} index={j} />
              ))}
            </div>
          </section>
        )}

        <Link href={`/styles/${next.key}`} className="group mt-24 flex items-center justify-between gap-6 border-y border-line py-8">
          <span>
            <span className="label block">Next style</span>
            <span className="display mt-2 block text-5xl transition-colors group-hover:text-acid sm:text-7xl">{next.name}</span>
          </span>
          <span className="grid size-12 shrink-0 place-items-center rounded-full border border-line-2 group-hover:border-acid group-hover:bg-acid group-hover:text-acid-ink">
            <ArrowRight />
          </span>
        </Link>
      </Container>
    </>
  );
}
