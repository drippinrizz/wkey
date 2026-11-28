import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, softwareApplicationJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, Faq, ArrowRight } from '@/components/store/bits';
import { ProductGrid, toCardProduct } from '@/components/store/product-card';
import { TemplateCard } from '@/components/store/template-card';
import { UtmCapture } from '@/components/store/utm-capture';
import { products, templatesForKinds } from '@/components/store/queries';
import { TOOL_BY_SLUG, TOOLS, type ToolContent } from '@/content/tools';
import { GUIDE_BY_SLUG } from '@/content/guides';
import { cn } from '@/lib/cn';

type Props = { params: Promise<{ tool: string }> };

const ACCENT: Record<ToolContent['accent'], { text: string; bg: string; ink: string }> = {
  acid: { text: 'text-acid', bg: 'bg-acid', ink: 'text-acid-ink' },
  signal: { text: 'text-signal', bg: 'bg-signal', ink: 'text-ink' },
  cobalt: { text: 'text-cobalt', bg: 'bg-cobalt', ink: 'text-bone' },
  bubble: { text: 'text-bubble', bg: 'bg-bubble', ink: 'text-ink' },
};

export function generateStaticParams() {
  return TOOLS.map((t) => ({ tool: t.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = TOOL_BY_SLUG[(await params).tool];
  if (!t) return {};
  return pageMetadata({ title: t.metaTitle, description: t.metaDescription, path: `/tools/${t.slug}` });
}

export default async function ToolPage({ params }: Props) {
  const t = TOOL_BY_SLUG[(await params).tool];
  if (!t) notFound();
  const [tpls, all] = await Promise.all([templatesForKinds(t.kinds), products({ limit: 500 })]);
  const byTool = all.filter((p) => p.tool === t.tool);
  const related = (byTool.length ? byTool : all.filter((p) => p.categorySlug === t.category)).slice(0, 4).map(toCardProduct);
  const guides = t.guides.map((g) => GUIDE_BY_SLUG[g]).filter(Boolean);
  const a = ACCENT[t.accent];
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Free tools', path: '/tools' },
    { name: t.name, path: `/tools/${t.slug}` },
  ];
  const freeCount = tpls.filter((x) => x.tier === 'free').length;

  return (
    <>
      <UtmCapture />
      <JsonLdScript
        data={[
          softwareApplicationJsonLd({ name: `WKeyClub ${t.name}`, description: t.metaDescription, path: `/tools/${t.slug}`, features: t.whatYouGet.map((w) => w.title) }),
          breadcrumbJsonLd(crumbs),
        ]}
      />

      {/* hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="grid-bg pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <Container className="relative pb-16 pt-10 sm:pt-14">
          <Breadcrumbs items={crumbs} />
          <div className="mt-10 grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="label flex items-center gap-3">
                <span className={a.text}>[ Free ]</span> {t.eyebrow}
              </div>
              <h1 className="display mt-5 text-[clamp(3.2rem,9.5vw,8.5rem)]">
                {t.h1.map((l, i) => (
                  <span key={i} className={cn('block', i === t.h1.length - 1 && a.text)}>
                    {l}
                  </span>
                ))}
              </h1>
              <p className="mt-8 max-w-2xl text-lg leading-relaxed text-bone-2">{t.intro}</p>
              <div className="mt-10 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href={t.cta.href} size="lg">
                  {t.cta.label} <ArrowRight />
                </ButtonLink>
                {tpls.length > 0 && (
                  <ButtonLink href="#templates" size="lg" variant="secondary">
                    Browse {tpls.length} templates
                  </ButtonLink>
                )}
              </div>
              <p className="label mt-5">No card · No trial · Free templates export clean</p>
            </div>
            <div className="lg:col-span-4 lg:self-end">
              <dl className="rounded-xs border border-line bg-ink/80">
                <div className="border-b border-line px-5 py-3">
                  <dt className="label text-bone">Spec sheet</dt>
                </div>
                {t.specs.map((s) => (
                  <div key={s.label} className="grid grid-cols-[96px_1fr] gap-4 border-b border-line px-5 py-3.5 last:border-b-0">
                    <dt className="label pt-0.5">{s.label}</dt>
                    <dd className="text-sm text-bone">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Container>
      </section>

      <Container>
        {/* what you get */}
        <section className="mt-24" aria-labelledby="get-title">
          <div className="label flex items-center gap-3 border-t border-line pt-6">
            <span className={a.text}>[ 01 ]</span> What you get
          </div>
          <h2 id="get-title" className="sr-only">
            What you get
          </h2>
          <div
            className={cn(
              'mt-10 grid gap-px border border-line bg-line sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2',
              t.whatYouGet.length === 3 ? 'lg:grid-cols-3 lg:[&>*:last-child:nth-child(odd)]:col-span-1' : 'lg:grid-cols-4',
            )}
          >
            {t.whatYouGet.map((w, i) => (
              <div key={w.title} className="bg-ink p-6">
                <div className={cn('display text-5xl', a.text)}>{String(i + 1).padStart(2, '0')}</div>
                <h3 className="mt-6 text-lg font-semibold">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">{w.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* templates */}
        <section id="templates" className="mt-28 scroll-mt-24" aria-labelledby="tpl-title">
          <div className="flex flex-col gap-4 border-t border-line pt-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="label flex items-center gap-3">
                <span className={a.text}>[ 02 ]</span> Templates {tpls.length > 0 && `· ${freeCount} free · ${tpls.length - freeCount} premium`}
              </div>
              <h2 id="tpl-title" className="display mt-4 text-5xl sm:text-6xl lg:text-7xl">
                Pick a starting point
              </h2>
            </div>
            <p className="max-w-sm text-sm text-mute">
              Every template opens in the studio with your Brand Vault applied. Premium ones are free to customize — you only pay to export without the watermark.
            </p>
          </div>
          {tpls.length ? (
            <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {tpls.slice(0, 12).map((x, i) => (
                <TemplateCard key={x.id} t={x} index={i} />
              ))}
            </div>
          ) : (
            <div className="grid-bg mt-10 flex flex-col items-start gap-5 rounded-xs border border-dashed border-line-2 p-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="display text-3xl">Start from a blank canvas</div>
                <p className="mt-1 text-sm text-mute">The studio opens with the right size and your Brand Vault already applied.</p>
              </div>
              <ButtonLink href={t.cta.href}>{t.cta.label}</ButtonLink>
            </div>
          )}
        </section>

        {/* how it works */}
        <section className="mt-28" aria-labelledby="how-title">
          <div className="label flex items-center gap-3 border-t border-line pt-6">
            <span className={a.text}>[ 03 ]</span> How it works
          </div>
          <h2 id="how-title" className="display mt-4 text-5xl sm:text-6xl lg:text-7xl">
            Three steps. That’s it.
          </h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
            {t.steps.map((s, i) => (
              <li key={s.title} className="relative border-t border-line-2 pt-6">
                <span className={cn('absolute -top-px left-0 h-px w-16', a.bg)} aria-hidden />
                <div className="label">Step {String(i + 1).padStart(2, '0')}</div>
                <h3 className="display mt-4 text-4xl">{s.title}</h3>
                <p className="mt-3 max-w-sm text-bone-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* FAQ */}
        <section className="mt-28 grid gap-10 lg:grid-cols-12" aria-labelledby="faq-title">
          <div className="lg:col-span-4">
            <div className="label flex items-center gap-3 border-t border-line pt-6">
              <span className={a.text}>[ 04 ]</span> Questions
            </div>
            <h2 id="faq-title" className="display mt-4 text-5xl sm:text-6xl">
              Good to know
            </h2>
            {guides.length > 0 && (
              <div className="mt-8 space-y-2">
                <div className="label">Install guides</div>
                {guides.map((g) => (
                  <Link key={g.slug} href={`/guides/${g.slug}`} className="group flex items-center justify-between gap-4 border-b border-line py-3 text-sm hover:text-acid">
                    {g.title} <ArrowRight className="shrink-0 text-mute group-hover:text-acid" />
                  </Link>
                ))}
              </div>
            )}
          </div>
          <Faq items={t.faq} className="lg:col-span-8" />
        </section>

        {related.length > 0 && (
          <section className="mt-28" aria-labelledby="rel-title">
            <div className="flex items-end justify-between gap-6 border-t border-line pt-6">
              <div>
                <div className="label flex items-center gap-3">
                  <span className={a.text}>[ 05 ]</span> From the shop
                </div>
                <h2 id="rel-title" className="display mt-4 text-5xl sm:text-6xl">
                  Ready-made packs
                </h2>
              </div>
              <Link href={`/shop/${t.category}`} className="label hidden items-center gap-2 text-bone hover:text-acid sm:flex">
                Shop the department <ArrowRight />
              </Link>
            </div>
            <ProductGrid products={related} className="mt-10" />
          </section>
        )}
      </Container>

      {/* closing band */}
      <section className={cn('mt-28', a.bg, a.ink)}>
        <Container className="flex flex-col items-start gap-8 py-16 md:flex-row md:items-end md:justify-between">
          <h2 className="display text-5xl sm:text-7xl">
            {t.name}.
            <br />
            Free. Right now.
          </h2>
          <Link href={t.cta.href} className="inline-flex h-13 items-center gap-2 rounded-xs bg-ink px-6 font-mono text-[13px] uppercase tracking-[0.12em] text-bone hover:bg-bone hover:text-ink">
            {t.cta.label} <ArrowRight />
          </Link>
        </Container>
      </section>
    </>
  );
}
