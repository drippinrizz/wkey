import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { STYLES, STYLE_MAP, type StyleKey } from '@wkey/templates';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs } from '@/components/store/bits';
import { ProductGrid, toCardProduct } from '@/components/store/product-card';
import { TemplateCard } from '@/components/store/template-card';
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
    title: `${s.name} stream overlays, thumbnails and brand kits`,
    description: `${s.blurb} ${STYLE_COPY[s.key]?.intro ?? ''} ${s.name} overlays, stream screens, thumbnails and widgets for Twitch, Kick and YouTube.`,
    path: `/styles/${s.key}`,
  });
}

export default async function StylePage({ params }: Props) {
  const s = STYLE_MAP[(await params).style as StyleKey];
  if (!s) notFound();
  const copy = STYLE_COPY[s.key];
  const [list, tpls] = await Promise.all([products({ style: s.key }), templates({ style: s.key })]);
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
      <Container className="pt-8 sm:pt-10">
        <Breadcrumbs items={crumbs} />
        <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="max-w-2xl lg:col-span-8">
            <h1 className="display text-[40px] sm:text-[52px]">{s.name}</h1>
            <p className="mt-4 text-[17px] text-bone-2">{copy?.intro ?? s.blurb}</p>
            <p className="mt-2 text-[14px] text-mute">
              {list.length} {list.length === 1 ? 'product' : 'products'}, {tpls.length} {tpls.length === 1 ? 'template' : 'templates'}
            </p>
          </div>
          <dl className="space-y-3 text-[14px] lg:col-span-4">
            {copy && (
              <>
                <div>
                  <dt className="text-mute">Good for</dt>
                  <dd className="text-bone-2">{copy.bestFor.join(', ')}</dd>
                </div>
                <div>
                  <dt className="text-mute">Fonts</dt>
                  <dd className="text-bone-2">{copy.fonts}</dd>
                </div>
              </>
            )}
            <div>
              <dt className="text-mute">Colors</dt>
              <dd className="mt-1 flex flex-wrap gap-3">
                {s.swatch.map((c) => (
                  <span key={c} className="flex items-center gap-1.5">
                    <span className="size-4 rounded-[4px] ring-1 ring-line-2" style={{ background: c }} aria-hidden />
                    <span className="font-mono text-[12px] text-bone-2">{c}</span>
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </div>

        <section className="mt-12" aria-labelledby="sp-title">
          <h2 id="sp-title" className="display text-3xl">
            {s.name} products
          </h2>
          <div className="mt-6">
            {list.length ? (
              <ProductGrid products={list.map(toCardProduct)} />
            ) : (
              <EmptyState
                title={`No ${s.name} products yet`}
                body="Browse the whole shop, or start from one of the templates in this style below."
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
          <section className="mt-20" aria-labelledby="st-title">
            <h2 id="st-title" className="display text-3xl">
              {s.name} templates
            </h2>
            <p className="mt-2 text-[15px] text-mute">Open any of them in the editor for free. Premium templates download with a watermark until you buy them.</p>
            <div className="mt-6 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {tpls.slice(0, 9).map((t) => (
                <TemplateCard key={t.id} t={t} />
              ))}
            </div>
          </section>
        )}

        <p className="mt-20 border-t border-line pt-6 text-[15px] text-bone-2">
          Next style:{' '}
          <Link href={`/styles/${next.key}`} className="font-semibold text-bone underline decoration-line-2 underline-offset-4 hover:decoration-bone">
            {next.name}
          </Link>
        </p>
      </Container>
    </>
  );
}
