import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { previewPath } from '@wkey/templates';
import { Container } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, softwareApplicationJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, Faq } from '@/components/store/bits';
import { ProductGrid, toCardProduct } from '@/components/store/product-card';
import { ProductImage } from '@/components/store/product-image';
import { TemplateCard } from '@/components/store/template-card';
import { UtmCapture } from '@/components/store/utm-capture';
import { categoryLabel, inSentence } from '@/components/store/filters';
import { templateKindLabel, templateName, TRANSPARENT_KINDS } from '@/components/store/files';
import { products, templatesForKinds } from '@/components/store/queries';
import { TOOL_BY_SLUG, TOOLS } from '@/content/tools';
import { GUIDE_BY_SLUG } from '@/content/guides';
import { cn } from '@/lib/cn';
import type { TemplateRow } from '@/server/types';

type Props = { params: Promise<{ tool: string }> };

export function generateStaticParams() {
  return TOOLS.map((t) => ({ tool: t.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = TOOL_BY_SLUG[(await params).tool];
  if (!t) return {};
  return pageMetadata({ title: t.metaTitle, description: t.metaDescription, path: `/tools/${t.slug}` });
}

/** Up to three templates for the hero, one per style where possible, free ones first. */
function heroPicks(list: TemplateRow[]): TemplateRow[] {
  const ordered = [...list.filter((x) => x.tier === 'free'), ...list.filter((x) => x.tier !== 'free')];
  const out: TemplateRow[] = [];
  for (const x of ordered) if (!out.some((o) => o.style === x.style)) out.push(x);
  for (const x of ordered) if (out.length < 3 && !out.includes(x)) out.push(x);
  return out.slice(0, 3);
}

export default async function ToolPage({ params }: Props) {
  const t = TOOL_BY_SLUG[(await params).tool];
  if (!t) notFound();
  const [tpls, all] = await Promise.all([templatesForKinds(t.kinds), products({ limit: 500 })]);
  const byTool = all.filter((p) => p.tool === t.tool);
  const related = (byTool.length ? byTool : all.filter((p) => p.categorySlug === t.category)).slice(0, 4).map(toCardProduct);
  const guides = t.guides.map((g) => GUIDE_BY_SLUG[g]).filter(Boolean);
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Free tools', path: '/tools' },
    { name: t.name, path: `/tools/${t.slug}` },
  ];
  const freeCount = tpls.filter((x) => x.tier === 'free').length;
  const hero = heroPicks(tpls);

  return (
    <>
      <UtmCapture />
      <JsonLdScript
        data={[
          softwareApplicationJsonLd({ name: `WKeyClub ${t.name}`, description: t.metaDescription, path: `/tools/${t.slug}`, features: t.whatYouGet.map((w) => w.title) }),
          breadcrumbJsonLd(crumbs),
        ]}
      />

      <Container className="pt-8 sm:pt-10">
        <Breadcrumbs items={crumbs} />
        <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5 lg:pt-4">
            <h1 className="display text-[40px] sm:text-[52px]">{t.title}</h1>
            <p className="mt-5 text-[17px] text-bone-2">{t.intro}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={t.cta.href} size="lg">
                {t.cta.label}
              </ButtonLink>
              {tpls.length > 0 && (
                <ButtonLink href="#templates" size="lg" variant="secondary">
                  See all {tpls.length} templates
                </ButtonLink>
              )}
            </div>
            <p className="mt-4 text-[14px] text-mute">Free to use. Sign in to save your work and download it.</p>

            <dl className="mt-10 space-y-3 border-t border-line pt-6 text-[14px]">
              {t.specs.map((s) => (
                <div key={s.label} className="grid grid-cols-[104px_1fr] gap-4">
                  <dt className="text-mute">{s.label}</dt>
                  <dd className="text-bone-2">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {hero.length > 0 && (
            <div className="grid content-start gap-4 sm:grid-cols-2 lg:col-span-7">
              {hero.map((x, i) => {
                const kind = templateKindLabel(x.kind);
                const name = templateName(x.name);
                return (
                  <figure key={x.id} className={cn(i === 0 && 'sm:col-span-2')}>
                    <Link href={`/studio/new?template=${encodeURIComponent(x.id)}`} className="group block">
                      <div className={cn('relative aspect-[16/10] overflow-hidden rounded-[6px]', TRANSPARENT_KINDS.has(x.kind) ? 'checker' : 'bg-ink-2')}>
                        <ProductImage
                          src={x.previewUrl || previewPath(x.id)}
                          alt={`${name}, ${kind.toLowerCase()} template`}
                          name={name}
                          label={kind}
                          sizes={i === 0 ? '(min-width: 1024px) 55vw, 100vw' : '(min-width: 1024px) 27vw, 50vw'}
                          preload
                        />
                      </div>
                      <figcaption className="mt-2 flex items-baseline justify-between gap-3 text-[14px]">
                        <span className="truncate font-medium text-bone group-hover:underline group-hover:underline-offset-4">{name}</span>
                        <span className="shrink-0 text-mute">{x.tier === 'free' ? 'Free' : 'Premium'}</span>
                      </figcaption>
                    </Link>
                  </figure>
                );
              })}
            </div>
          )}
        </div>

        <section className="mt-20" aria-labelledby="get-title">
          <h2 id="get-title" className="display text-3xl">
            What it does
          </h2>
          <ul className={cn('mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2', t.whatYouGet.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}>
            {t.whatYouGet.map((w) => (
              <li key={w.title}>
                <h3 className="font-semibold">{w.title}</h3>
                <p className="mt-1 text-[15px] text-bone-2">{w.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="templates" className="mt-20 scroll-mt-24" aria-labelledby="tpl-title">
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between md:gap-6">
            <h2 id="tpl-title" className="display text-3xl">
              Templates
            </h2>
            {tpls.length > 0 && (
              <p className="max-w-xl text-[15px] text-mute">
                {freeCount} free, {tpls.length - freeCount} premium. Premium templates are free to edit; you pay to download them without the watermark.
              </p>
            )}
          </div>
          {tpls.length ? (
            <div className="mt-6 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {tpls.slice(0, 12).map((x) => (
                <TemplateCard key={x.id} t={x} />
              ))}
            </div>
          ) : (
            <div className="mt-6 flex flex-col items-start gap-4 rounded-[8px] bg-ink-2 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-xl font-bold">Start from a blank canvas</h3>
                <p className="mt-1 text-[15px] text-bone-2">The editor opens at the right size, with your brand vault already applied.</p>
              </div>
              <ButtonLink href={t.cta.href} variant="secondary">
                {t.cta.label}
              </ButtonLink>
            </div>
          )}
        </section>

        <section className="mt-20" aria-labelledby="how-title">
          <h2 id="how-title" className="display text-3xl">
            How it works
          </h2>
          <ol className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-3">
            {t.steps.map((s, i) => (
              <li key={s.title}>
                <h3 className="font-semibold">
                  {i + 1}. {s.title}
                </h3>
                <p className="mt-1 text-[15px] text-bone-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-20 grid gap-10 lg:grid-cols-12" aria-labelledby="faq-title">
          <div className="lg:col-span-4">
            <h2 id="faq-title" className="display text-3xl">
              Common questions
            </h2>
            {guides.length > 0 && (
              <div className="mt-6">
                <h3 className="text-[14px] font-semibold text-bone-2">Setup guides</h3>
                <ul className="mt-2 space-y-2 text-[15px]">
                  {guides.map((g) => (
                    <li key={g.slug}>
                      <Link href={`/guides/${g.slug}`} className="text-bone-2 underline decoration-line-2 underline-offset-4 hover:text-bone">
                        {g.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <Faq items={t.faq} className="lg:col-span-8" />
        </section>

        {related.length > 0 && (
          <section className="mt-20" aria-labelledby="rel-title">
            <div className="flex items-end justify-between gap-6">
              <h2 id="rel-title" className="display text-3xl">
                Ready-made packs in the shop
              </h2>
              <Link href={`/shop/${t.category}`} className="hidden text-[15px] font-medium text-bone-2 hover:text-bone sm:block">
                See all {inSentence(categoryLabel(t.category, 'products'))}
              </Link>
            </div>
            <ProductGrid products={related} className="mt-6" />
          </section>
        )}
      </Container>
    </>
  );
}
