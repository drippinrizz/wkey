import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { STYLE_MAP, type StyleKey } from '@wkey/templates';
import { Container, Badge } from '@/components/ui/primitives';
import { getProductBySlug } from '@/server/catalog';
import { getUser } from '@/server/auth';
import { ownsProduct } from '@/server/entitlements';
import type { Product } from '@/server/types';
import { formatPrice } from '@/lib/site';
import { pageMetadata, productJsonLd, breadcrumbJsonLd, clampDescription, toAbsolute } from '@/lib/seo';
import { UtmCapture } from '@/components/store/utm-capture';
import { JsonLdScript, Breadcrumbs, Price } from '@/components/store/bits';
import { ProductGallery } from '@/components/store/product-gallery';
import { BuyBox, ViewTracker } from '@/components/store/buy-box';
import { Description } from '@/components/store/description';
import { ProductGrid, toCardProduct, discountPercent } from '@/components/store/product-card';
import { RarityBadge } from '@/components/store/rarity-badge';
import { rarityMetaOf } from '@/lib/rarity';
import { ProductImage } from '@/components/store/product-image';
import { kindLabel, categoryLabel, platformLabel, inSentence } from '@/components/store/filters';
import { fileRows } from '@/components/store/files';
import { relatedProducts, bundleParts, productTemplates } from '@/components/store/queries';
import { marketExtrasForProduct, creatorFilesForProduct } from '@/server/market/catalog';
import { ProductReviews, ReportAsset, Stars } from '@/components/store/reviews';
import { GUIDE_BY_SLUG, type Guide } from '@/content/guides';
import { TOOLS } from '@/content/tools';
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
  const style = p.style ? STYLE_MAP[p.style as StyleKey] : undefined;
  return pageMetadata({
    title: p.seoTitle || `${p.name}, ${kindLabel(p.kind).toLowerCase()}${style ? ` in the ${style.name} style` : ''}`,
    description: p.seoDescription || `${p.tagline} ${clampDescription(p.description, 120)}`,
    path: `/products/${p.slug}`,
    image: img ? { url: img.url, alt: img.alt || `${p.name} preview` } : null,
  });
}

const listClass = 'list-disc space-y-1.5 pl-5 text-[15px] text-bone-2 marker:text-mute-2';
const linkClass = 'text-bone-2 underline decoration-line-2 underline-offset-4 hover:text-bone';

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) notFound();

  const user = await getUser().catch(() => null);
  const [owned, related, parts, market] = await Promise.all([
    user ? ownsProduct(user.id, p.id).catch(() => false) : Promise.resolve(false),
    relatedProducts(p),
    p.kind === 'bundle' && p.bundleProductIds.length ? bundleParts(p) : Promise.resolve([] as Product[]),
    marketExtrasForProduct(p.id).catch(() => ({ creator: null, rating: null })),
  ]);
  const creatorFiles = market.creator ? await creatorFilesForProduct(p.id) : [];
  const templateIds = p.templateIds.length ? p.templateIds : parts.flatMap((x) => x.templateIds);
  const files = fileRows(await productTemplates(templateIds));

  const style = p.style ? STYLE_MAP[p.style as StyleKey] : undefined;
  const images = p.media.filter((m) => m.kind === 'image').map((m) => ({ url: m.url, alt: m.alt || `${p.name} preview` }));
  const firstTemplate = templateIds[0] ?? null;
  const studioHref = firstTemplate ? `/studio/new?template=${encodeURIComponent(firstTemplate)}` : null;
  const off = discountPercent(p.priceCents, p.compareAtCents);
  const guides = installGuides(p);
  const partsTotal = parts.reduce((s, x) => s + x.priceCents, 0);
  const saving = Math.max(0, partsTotal - p.priceCents);
  const tool = p.tool ? TOOLS.find((t) => t.tool === p.tool) : undefined;
  const license = LICENSE_SUMMARY[p.licenseType];
  const categoryName = categoryLabel(p.categorySlug, p.categoryName ?? '');
  const noun = p.kind === 'bundle' ? 'bundle' : p.kind === 'template' ? 'template' : p.kind === 'widget' ? 'widget' : p.kind === 'document' ? 'document' : 'pack';

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/shop' },
    ...(p.categorySlug && categoryName ? [{ name: categoryName, path: `/shop/${p.categorySlug}` }] : []),
    { name: p.name, path: `/products/${p.slug}` },
  ];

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

        <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <ProductGallery items={images} name={p.name} style={p.style} label={kindLabel(p.kind)} />
          </div>

          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              {(() => {
                const rarity = rarityMetaOf(p);
                return (
                  <div className="mb-3 flex items-center gap-2.5">
                    <RarityBadge tier={rarity.tier} size="md" />
                    <span className="text-[13px] text-mute">{rarity.blurb}</span>
                  </div>
                );
              })()}
              <h1 className="display text-[32px] sm:text-[40px]">{p.name}</h1>
              {market.creator && (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-[14px] text-bone-2">
                  by{' '}
                  <Link href={`/market?creator=${market.creator.handle}`} className="font-medium text-bone hover:underline hover:underline-offset-4">
                    {market.creator.storeName}
                  </Link>
                  {market.rating && (
                    <span className="inline-flex items-center gap-1 text-mute">
                      <Stars value={market.rating.average} />({market.rating.count})
                    </span>
                  )}
                </p>
              )}
              <p className="mt-2 text-[14px] text-mute">
                {kindLabel(p.kind)}
                {style && (
                  <>
                    {' · '}
                    <Link href={`/styles/${style.key}`} className="hover:text-bone hover:underline hover:underline-offset-4">
                      {style.name} style
                    </Link>
                  </>
                )}
              </p>
              {p.tagline && <p className="mt-4 text-[17px] text-bone-2">{p.tagline}</p>}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Price cents={p.priceCents} compareAt={p.compareAtCents} currency={p.currency} size="lg" />
                {off > 0 && <Badge>Save {off}%</Badge>}
              </div>
              <p className="mt-1.5 text-[14px] text-mute">
                {p.priceCents === 0
                  ? 'Free to download and keep. Sign in to add it to your library.'
                  : p.kind === 'bundle' && saving > 0
                    ? `One-time payment. ${formatPrice(saving, p.currency)} less than buying the ${parts.length} products separately.`
                    : 'One-time payment. It’s in your library as soon as you’ve paid.'}
              </p>

              <div className="mt-6">
                <BuyBox slug={p.slug} name={p.name} priceCents={p.priceCents} owned={owned} studioHref={studioHref} />
              </div>
              {studioHref && !owned && p.priceCents > 0 && (
                <p className="mt-3 text-[14px] text-mute">You can edit it with your own name and colors before you buy. Downloads show a watermark until you pay.</p>
              )}

              {p.included.length > 0 && (
                <div className="mt-8">
                  <h2 className="text-[15px] font-semibold">What’s included</h2>
                  <ul className={`mt-2 ${listClass}`}>
                    {p.included.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              )}

              <dl className="mt-6 space-y-1.5 text-[14px]">
                {p.platforms.length > 0 && (
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-mute">Works with</dt>
                    <dd className="text-bone-2">{p.platforms.map(platformLabel).join(', ')}</dd>
                  </div>
                )}
                {tool && (
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-mute">Edit it in</dt>
                    <dd>
                      <Link href={`/tools/${tool.slug}`} className={linkClass}>
                        {tool.name}
                      </Link>
                    </dd>
                  </div>
                )}
                <div className="flex gap-2">
                  <dt className="shrink-0 text-mute">License</dt>
                  <dd>
                    <a href="#license" className={linkClass}>
                      {license.name}
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        <div className="mt-20 max-w-4xl space-y-16">
          {creatorFiles.length > 0 && (
            <section aria-labelledby="downloads-title">
              <h2 id="downloads-title" className="display text-3xl">
                Files you get
              </h2>
              <p className="mt-2 text-[15px] text-mute">
                {creatorFiles.length} file{creatorFiles.length === 1 ? '' : 's'}, downloadable from your library right after purchase.
              </p>
              <ul className="mt-5 max-w-2xl border-t border-line">
                {creatorFiles.map((f) => (
                  <li key={f.filename} className="flex items-baseline justify-between gap-6 border-b border-line py-3 text-[14px]">
                    <span className="min-w-0 truncate font-medium text-bone">{f.filename}</span>
                    <span className="shrink-0 font-mono text-[13px] text-bone-2">
                      {f.bytes >= 1048576 ? `${(f.bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(f.bytes / 1024))} KB`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {files.length > 0 && (
            <section aria-labelledby="files-title">
              <h2 id="files-title" className="display text-3xl">
                Files and sizes
              </h2>
              <p className="mt-2 text-[15px] text-mute">
                {files.length === 1 ? '1 template' : `${files.length} templates`}. Edit each one in your browser, then download it in the formats listed.
              </p>
              <ul className="mt-5 border-t border-line sm:hidden">
                {files.map((f) => (
                  <li key={f.id} className="border-b border-line py-3 text-[14px]">
                    <span className="font-medium text-bone">{f.name}</span>
                    <span className="block text-[13px] text-mute">
                      {f.kind}
                      {f.parts.length > 0 && `: ${f.parts.join(', ')}`}
                    </span>
                    <span className="mt-1.5 block font-mono text-[13px] text-bone-2">{f.sizes.join(', ')}</span>
                    <span className="block text-bone-2">{f.formats.join(', ')}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 hidden sm:block">
                <table className="w-full border-collapse text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-line text-[13px] text-mute">
                      <th scope="col" className="py-2.5 pr-4 font-medium">
                        Template
                      </th>
                      <th scope="col" className="py-2.5 pr-4 font-medium">
                        Size in pixels
                      </th>
                      <th scope="col" className="py-2.5 font-medium">
                        Download as
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {files.map((f) => (
                      <tr key={f.id} className="border-b border-line align-top">
                        <td className="py-3 pr-4">
                          <span className="font-medium text-bone">{f.name}</span>
                          <span className="block text-[13px] text-mute">
                            {f.kind}
                            {f.parts.length > 0 && `: ${f.parts.join(', ')}`}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 font-mono text-[13px] text-bone-2">
                          {f.sizes.map((sz) => (
                            <span key={sz} className="block">
                              {sz}
                            </span>
                          ))}
                        </td>
                        <td className="py-3 text-bone-2">{f.formats.join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {parts.length > 0 && (
            <section aria-labelledby="bundle-title">
              <h2 id="bundle-title" className="display text-3xl">
                What’s in the bundle
              </h2>
              <ul className="mt-5 border-t border-line">
                {parts.map((x) => {
                  const img = x.media.find((m) => m.kind === 'image');
                  return (
                    <li key={x.id} className="border-b border-line">
                      <Link href={`/products/${x.slug}`} className="group grid grid-cols-[88px_1fr_auto] items-center gap-4 py-3 sm:grid-cols-[112px_1fr_auto]">
                        <span className="relative block aspect-[16/10] overflow-hidden rounded-[6px] bg-ink-2">
                          <ProductImage src={img?.url} alt={img?.alt || `${x.name} preview`} name={x.name} sizes="112px" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium text-bone group-hover:underline group-hover:underline-offset-4">{x.name}</span>
                          <span className="block truncate text-[13px] text-mute">{kindLabel(x.kind)}</span>
                        </span>
                        <span className="text-[14px] tabular-nums text-bone-2">{formatPrice(x.priceCents, x.currency)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <dl className="ml-auto mt-4 max-w-xs space-y-1.5 text-[14px] tabular-nums">
                <div className="flex justify-between gap-6">
                  <dt className="text-mute">Bought separately</dt>
                  <dd className="text-bone-2">{formatPrice(partsTotal, p.currency)}</dd>
                </div>
                <div className="flex justify-between gap-6 font-semibold">
                  <dt>Bundle price</dt>
                  <dd>{formatPrice(p.priceCents, p.currency)}</dd>
                </div>
                {saving > 0 && (
                  <div className="flex justify-between gap-6">
                    <dt className="text-mute">You save</dt>
                    <dd className="text-bone-2">{formatPrice(saving, p.currency)}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {(p.description || p.tagline) && (
            <section aria-labelledby="about-title">
              <h2 id="about-title" className="display text-3xl">
                About this {noun}
              </h2>
              <div className="mt-4">
                <Description source={p.description || p.tagline} />
              </div>
            </section>
          )}

          <section aria-labelledby="use-title">
            <h2 id="use-title" className="display text-3xl">
              How to use it
            </h2>
            {guides.length > 0 ? (
              <ul className="mt-5 border-t border-line">
                {guides.map((g) => (
                  <li key={g.slug} className="border-b border-line">
                    <Link href={`/guides/${g.slug}`} className="group flex flex-col gap-0.5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                      <span className="font-medium text-bone group-hover:underline group-hover:underline-offset-4">{g.title}</span>
                      <span className="shrink-0 text-[13px] text-mute">
                        {g.app}, {g.minutes} min
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <ol className="mt-4 max-w-2xl list-decimal space-y-2.5 pl-5 text-bone-2 marker:text-mute">
                <li>
                  <span className="font-semibold text-bone">Open it in the editor.</span> Your name, colors and fonts from the brand vault are already filled in.
                </li>
                <li>
                  <span className="font-semibold text-bone">Change what you need.</span> Edit the words, swap the images and move anything that isn’t locked.
                </li>
                <li>
                  <span className="font-semibold text-bone">Download it.</span> PNG, JPG or WebP for images, PDF for documents. Then upload it wherever it goes.
                </li>
              </ol>
            )}
          </section>

          <section id="license" className="scroll-mt-24" aria-labelledby="license-title">
            <h2 id="license-title" className="display text-3xl">
              {license.name}
            </h2>
            <p className="mt-2 max-w-2xl text-bone-2">{license.oneLiner}</p>
            <div className="mt-5 grid max-w-2xl gap-6 sm:grid-cols-2">
              <div>
                <h3 className="text-[15px] font-semibold">You can</h3>
                <ul className={`mt-2 ${listClass}`}>
                  {license.can.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-[15px] font-semibold">You can’t</h3>
                <ul className={`mt-2 ${listClass}`}>
                  {license.cannot.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
            <Link href="/licensing" className={`mt-5 inline-block text-[15px] font-medium ${linkClass}`}>
              Read the full license
            </Link>
          </section>

          {market.creator && (
            <>
              <ProductReviews slug={p.slug} />
              <ReportAsset slug={p.slug} />
            </>
          )}
        </div>

        {related.length > 0 && (
          <section className="mt-20" aria-labelledby="related-title">
            <div className="flex items-end justify-between gap-6">
              <h2 id="related-title" className="display text-3xl">
                {style ? `More in the ${style.name} style` : 'Related products'}
              </h2>
              {p.categorySlug && categoryName && (
                <Link href={`/shop/${p.categorySlug}`} className="hidden text-[15px] font-medium text-bone-2 hover:text-bone sm:block">
                  See all {inSentence(categoryName)}
                </Link>
              )}
            </div>
            <ProductGrid products={related.map(toCardProduct)} className="mt-6" />
          </section>
        )}
      </Container>
    </>
  );
}
