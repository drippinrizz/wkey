import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { STYLE_MAP, TOOL_ROUTES, type StyleKey } from '@wkey/templates';
import { Container, Badge } from '@/components/ui/primitives';
import { getProductBySlug } from '@/server/catalog';
import { getUser } from '@/server/auth';
import { ownsProduct } from '@/server/entitlements';
import type { Product } from '@/server/types';
import { formatPrice } from '@/lib/site';
import { pageMetadata, productJsonLd, breadcrumbJsonLd, clampDescription, toAbsolute } from '@/lib/seo';
import { UtmCapture } from '@/components/store/utm-capture';
import { JsonLdScript, Breadcrumbs, Price, SwatchDots, ArrowRight, ArrowUpRight } from '@/components/store/bits';
import { ProductGallery } from '@/components/store/product-gallery';
import { BuyBox, ViewTracker } from '@/components/store/buy-box';
import { Description } from '@/components/store/description';
import { ProductGrid, toCardProduct, discountPercent } from '@/components/store/product-card';
import { ProductImage } from '@/components/store/product-image';
import { kindLabel } from '@/components/store/filters';
import { relatedProducts, bundleParts } from '@/components/store/queries';
import { GUIDE_BY_SLUG, type Guide } from '@/content/guides';
import { LICENSE_SUMMARY } from '@/content/licensing';

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string): Promise<Product | null> {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  try {
    return await getProductBySlug(slug);
  } catch (err) {
    console.error('[store] product load failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

const TOOL_GUIDE: Partial<Record<string, string>> = {
  overlay: 'obs-overlay',
  'stream-screens': 'obs-stream-screens',
  widgets: 'obs-widgets',
  social: 'twitch-panels',
};

function installGuides(p: Product): Guide[] {
  const slugs = [
    p.installGuide,
    p.tool ? TOOL_GUIDE[p.tool] : undefined,
    p.tool === 'widgets' || p.tool === 'overlay' ? 'obs-browser-source' : undefined,
    p.tool === 'overlay' || p.tool === 'stream-screens' || p.tool === 'widgets' ? 'streamlabs' : undefined,
  ];
  const out: Guide[] = [];
  for (const s of slugs) if (s && GUIDE_BY_SLUG[s] && !out.some((g) => g.slug === s)) out.push(GUIDE_BY_SLUG[s]);
  return out.slice(0, 3);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return { title: 'Product not found', robots: { index: false } };
  const img = p.media.find((m) => m.kind === 'image');
  return pageMetadata({
    title: p.seoTitle || `${p.name} — ${kindLabel(p.kind)}${p.style ? ` · ${STYLE_MAP[p.style as StyleKey]?.name ?? ''}` : ''}`.replace(/ · $/, ''),
    description: p.seoDescription || `${p.tagline} ${clampDescription(p.description, 120)}`,
    path: `/products/${p.slug}`,
    image: img ? { url: img.url, alt: img.alt || `${p.name} preview` } : null,
  });
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) notFound();

  const user = await getUser().catch(() => null);
  const [owned, related, parts] = await Promise.all([
    user ? ownsProduct(user.id, p.id).catch(() => false) : Promise.resolve(false),
    relatedProducts(p),
    p.kind === 'bundle' && p.bundleProductIds.length ? bundleParts(p) : Promise.resolve([] as Product[]),
  ]);

  const style = p.style ? STYLE_MAP[p.style as StyleKey] : undefined;
  const images = p.media.filter((m) => m.kind === 'image').map((m) => ({ url: m.url, alt: m.alt || `${p.name} preview` }));
  const firstTemplate = p.templateIds[0] ?? parts.find((x) => x.templateIds.length)?.templateIds[0] ?? null;
  const studioHref = firstTemplate ? `/studio/new?template=${encodeURIComponent(firstTemplate)}` : null;
  const off = discountPercent(p.priceCents, p.compareAtCents);
  const guides = installGuides(p);
  const partsTotal = parts.reduce((s, x) => s + x.priceCents, 0);
  const saving = Math.max(0, partsTotal - p.priceCents);
  const tool = p.tool ? TOOL_ROUTES[p.tool] : null;
  const license = LICENSE_SUMMARY[p.licenseType];

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/shop' },
    ...(p.categorySlug && p.categoryName ? [{ name: p.categoryName, path: `/shop/${p.categorySlug}` }] : []),
    { name: p.name, path: `/products/${p.slug}` },
  ];

  let n = 0;
  const idx = () => String(++n).padStart(2, '0');

  return (
    <>
      <JsonLdScript
        data={[
          productJsonLd({
            name: p.name,
            slug: p.slug,
            description: `${p.tagline} ${p.description}`,
            priceCents: p.priceCents,
            currency: p.currency,
            images: images.length ? images.map((i) => i.url) : [toAbsolute('/og.png')],
            category: p.categoryName,
          }),
          breadcrumbJsonLd(crumbs),
        ]}
      />
      <ViewTracker slug={p.slug} />
      <UtmCapture />
      <Container className="pt-8 sm:pt-10">
        <Breadcrumbs items={crumbs} />

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <ProductGallery items={images} name={p.name} style={p.style} label={kindLabel(p.kind)} />
          </div>

          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <div className="label flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="text-acid">{kindLabel(p.kind)}</span>
                {style && (
                  <Link href={`/styles/${style.key}`} className="flex items-center gap-2 hover:text-bone">
                    <SwatchDots style={style.key} /> {style.name}
                  </Link>
                )}
              </div>
              <h1 className="display mt-4 text-5xl sm:text-6xl xl:text-7xl">{p.name}</h1>
              <p className="mt-4 text-lg leading-snug text-bone-2">{p.tagline}</p>

              <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
                <Price cents={p.priceCents} compareAt={p.compareAtCents} currency={p.currency} size="lg" />
                {off > 0 && <Badge tone="signal">Save {off}%</Badge>}
                {p.kind === 'bundle' && saving > 0 && <Badge tone="outline">{formatPrice(saving, p.currency)} less than separately</Badge>}
              </div>
              <p className="label mt-3">
                {license.name} · {p.priceCents === 0 ? 'Free forever' : 'One-time payment'} · Instant access
              </p>

              <div className="mt-6">
                <BuyBox slug={p.slug} name={p.name} priceCents={p.priceCents} owned={owned} studioHref={studioHref} />
              </div>
              {studioHref && !owned && p.priceCents > 0 && (
                <p className="mt-3 text-sm text-mute">Preview before you buy: customize it free in the studio with your own name and colors. Paying removes the preview watermark.</p>
              )}

              <dl className="mt-8 divide-y divide-line border-y border-line text-sm">
                {p.included.length > 0 && (
                  <div className="grid grid-cols-[110px_1fr] gap-4 py-4">
                    <dt className="label pt-0.5">Includes</dt>
                    <dd>
                      <ul className="space-y-1.5">
                        {p.included.map((it) => (
                          <li key={it} className="flex gap-2 text-bone">
                            <span className="text-acid" aria-hidden>
                              +
                            </span>
                            {it}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
                {p.platforms.length > 0 && (
                  <div className="grid grid-cols-[110px_1fr] gap-4 py-4">
                    <dt className="label pt-1">Works with</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {p.platforms.map((pl) => (
                        <Badge key={pl} tone="outline">
                          {pl}
                        </Badge>
                      ))}
                    </dd>
                  </div>
                )}
                {tool && (
                  <div className="grid grid-cols-[110px_1fr] gap-4 py-4">
                    <dt className="label pt-0.5">Opens in</dt>
                    <dd>
                      <Link href={tool.landing} className="text-bone underline decoration-line-2 underline-offset-4 hover:text-acid hover:decoration-acid">
                        {tool.label}
                      </Link>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>

        {/* ───────── details ───────── */}
        <div className="mt-24 space-y-20">
          <DetailSection index={idx()} label="About this pack">
            <Description source={p.description || p.tagline} />
          </DetailSection>

          {parts.length > 0 && (
            <DetailSection index={idx()} label="In this bundle">
              <ul className="divide-y divide-line border-y border-line">
                {parts.map((x) => {
                  const img = x.media.find((m) => m.kind === 'image');
                  return (
                    <li key={x.id}>
                      <Link href={`/products/${x.slug}`} className="group grid grid-cols-[88px_1fr_auto] items-center gap-4 py-4 sm:grid-cols-[120px_1fr_auto] sm:gap-6">
                        <span className="relative block aspect-[16/10] overflow-hidden rounded-xs border border-line">
                          <ProductImage src={img?.url} alt={img?.alt || `${x.name} preview`} name={x.name} style={x.style} label=" " index=" " sizes="120px" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold group-hover:text-acid">{x.name}</span>
                          <span className="label mt-1 block truncate">{kindLabel(x.kind)}</span>
                        </span>
                        <span className="font-mono text-sm text-mute line-through decoration-mute-2">{formatPrice(x.priceCents, x.currency)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-6 grid max-w-md grid-cols-[1fr_auto] gap-y-2 font-mono text-sm">
                <span className="text-mute">Bought separately</span>
                <span className="text-right text-mute">{formatPrice(partsTotal, p.currency)}</span>
                <span className="text-bone">Bundle price</span>
                <span className="text-right text-bone">{formatPrice(p.priceCents, p.currency)}</span>
                {saving > 0 && (
                  <>
                    <span className="text-acid">You save</span>
                    <span className="text-right text-acid">{formatPrice(saving, p.currency)}</span>
                  </>
                )}
              </div>
            </DetailSection>
          )}

          <DetailSection index={idx()} label="How to use it">
            {guides.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {guides.map((g) => (
                  <Link
                    key={g.slug}
                    href={`/guides/${g.slug}`}
                    className="group flex flex-col justify-between gap-8 rounded-xs border border-line p-5 transition-colors hover:border-line-2 hover:bg-ink-2"
                  >
                    <span className="label flex items-center justify-between">
                      {g.app} · {g.minutes} min <ArrowRight className="text-mute group-hover:text-acid" />
                    </span>
                    <span className="font-semibold leading-snug group-hover:text-acid">{g.title}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <ol className="max-w-2xl space-y-4">
                {[
                  ['Open it in the studio', 'Your Brand Vault fills in your handle, colors and fonts automatically.'],
                  ['Make it yours', 'Change the words, swap images, adjust anything that isn’t part of the locked design.'],
                  ['Export', 'Download PNG, JPG or WebP (or PDF for documents) and upload it wherever it goes.'],
                ].map(([t, b], i) => (
                  <li key={t} className="flex gap-5">
                    <span className="label mt-1 text-acid">{String(i + 1).padStart(2, '0')}</span>
                    <div>
                      <div className="font-semibold">{t}</div>
                      <div className="text-sm text-mute">{b}</div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </DetailSection>

          <DetailSection index={idx()} label="License">
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <div className="display text-3xl">{license.name}</div>
                <p className="mt-2 text-sm text-mute">{license.oneLiner}</p>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <ul className="space-y-2 text-sm">
                  {license.can.map((c) => (
                    <li key={c} className="flex gap-2 text-bone-2">
                      <span className="text-acid" aria-hidden>
                        ✓
                      </span>
                      {c}
                    </li>
                  ))}
                </ul>
                <ul className="space-y-2 text-sm">
                  {license.cannot.map((c) => (
                    <li key={c} className="flex gap-2 text-mute">
                      <span className="text-signal" aria-hidden>
                        ✕
                      </span>
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Link href="/licensing" className="label mt-8 inline-flex items-center gap-2 text-bone hover:text-acid">
              Full license terms <ArrowUpRight />
            </Link>
          </DetailSection>

          {related.length > 0 && (
            <section aria-labelledby="related-title">
              <div className="flex items-end justify-between gap-6 border-t border-line pt-6">
                <div>
                  <div className="label flex items-center gap-3">
                    <span className="text-acid">[ {idx()} ]</span> {style ? `More ${style.name}` : 'More like this'}
                  </div>
                  <h2 id="related-title" className="display mt-4 text-5xl sm:text-6xl">
                    Pairs well with
                  </h2>
                </div>
                {p.categorySlug && (
                  <Link href={`/shop/${p.categorySlug}`} className="label hidden items-center gap-2 text-bone hover:text-acid sm:flex">
                    All {p.categoryName} <ArrowRight />
                  </Link>
                )}
              </div>
              <ProductGrid products={related.map(toCardProduct)} className="mt-10" />
            </section>
          )}
        </div>
      </Container>
    </>
  );
}

function DetailSection({ index, label, children }: { index: string; label: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-line pt-6 lg:grid-cols-12">
      <div className="label flex items-start gap-3 lg:col-span-3">
        <span className="text-acid">[ {index} ]</span> {label}
      </div>
      <div className="lg:col-span-9">{children}</div>
    </section>
  );
}
