import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, howToJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, ArrowRight } from '@/components/store/bits';
import { GUIDES, GUIDE_BY_SLUG } from '@/content/guides';
import { TOOL_BY_SLUG } from '@/content/tools';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = GUIDE_BY_SLUG[(await params).slug];
  if (!g) return {};
  return pageMetadata({ title: g.metaTitle, description: g.description, path: `/guides/${g.slug}`, type: 'article' });
}

function fmtDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export default async function GuidePage({ params }: Props) {
  const g = GUIDE_BY_SLUG[(await params).slug];
  if (!g) notFound();
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/guides' },
    { name: g.app, path: `/guides/${g.slug}` },
  ];
  const related = g.related.map((s) => GUIDE_BY_SLUG[s]).filter(Boolean);
  const tools = g.toolSlugs.map((s) => TOOL_BY_SLUG[s]).filter(Boolean);
  const stepText = (s: (typeof g.steps)[number]) => (s.settings?.length ? `${s.text} ${s.settings.map((x) => `${x.label}: ${x.value}.`).join(' ')}` : s.text);

  return (
    <>
      <JsonLdScript
        data={[
          howToJsonLd({
            name: g.title,
            description: g.description,
            path: `/guides/${g.slug}`,
            totalTimeMinutes: g.minutes,
            tools: g.tools,
            steps: g.steps.map((s) => ({ name: s.name, text: stepText(s) })),
          }),
          breadcrumbJsonLd(crumbs),
        ]}
      />
      <Container className="pt-10 sm:pt-14">
        <Breadcrumbs items={crumbs} />
        <header className="mt-10 max-w-5xl">
          <div className="label flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-acid">[ Guide ]</span>
            <span>{g.app}</span>
            <span className="text-mute-2">·</span>
            <span>{g.minutes} min</span>
            <span className="text-mute-2">·</span>
            <span>{g.steps.length} steps</span>
            <span className="text-mute-2">·</span>
            <time dateTime={g.updated}>Updated {fmtDate(g.updated)}</time>
          </div>
          <h1 className="display mt-5 text-5xl sm:text-7xl lg:text-8xl">{g.title}</h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-bone-2">{g.intro}</p>
        </header>

        <div className="mt-16 grid gap-12 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="lg:sticky lg:top-24">
              <div className="rounded-xs border border-line bg-ink-2 p-5">
                <div className="label text-bone">Before you start</div>
                <ul className="mt-4 space-y-2.5 text-sm text-bone-2">
                  {g.needs.map((n) => (
                    <li key={n} className="flex gap-2.5">
                      <span className="mt-1.5 size-1.5 shrink-0 bg-acid" aria-hidden />
                      {n}
                    </li>
                  ))}
                </ul>
              </div>
              <nav aria-label="Steps" className="mt-6 hidden lg:block">
                <div className="label mb-3">Steps</div>
                <ol className="space-y-2 text-sm">
                  {g.steps.map((s, i) => (
                    <li key={s.name}>
                      <a href={`#step-${i + 1}`} className="flex gap-3 text-mute hover:text-acid">
                        <span className="font-mono text-[11px] text-mute-2">{String(i + 1).padStart(2, '0')}</span>
                        {s.name}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </div>
          </aside>

          <div className="lg:col-span-9">
            <ol className="border-t border-line">
              {g.steps.map((s, i) => (
                <li key={s.name} id={`step-${i + 1}`} className="grid scroll-mt-24 gap-4 border-b border-line py-8 sm:grid-cols-[88px_1fr] sm:gap-6">
                  <div className="display text-5xl text-acid sm:text-6xl">{String(i + 1).padStart(2, '0')}</div>
                  <div>
                    <h2 className="text-xl font-bold sm:text-2xl">{s.name}</h2>
                    <p className="mt-3 max-w-2xl leading-relaxed text-bone-2">{s.text}</p>
                    {s.settings && (
                      <dl className="mt-5 max-w-2xl divide-y divide-line rounded-xs border border-line bg-ink-2">
                        {s.settings.map((x) => (
                          <div key={x.label} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,240px)_1fr] sm:gap-6">
                            <dt className="font-mono text-[12px] uppercase tracking-[0.08em] text-bone">{x.label}</dt>
                            <dd className="text-sm text-bone-2">{x.value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {g.tips.length > 0 && (
              <section className="mt-16" aria-labelledby="tips-title">
                <div className="label flex items-center gap-3">
                  <span className="text-acid">[ + ]</span> Tips & fixes
                </div>
                <h2 id="tips-title" className="sr-only">
                  Tips and fixes
                </h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {g.tips.map((t) => (
                    <div key={t.title} className="rounded-xs border border-line p-5">
                      <h3 className="font-semibold">{t.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-mute">{t.body}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {tools.length > 0 && (
              <div className="mt-16 flex flex-col gap-6 rounded-xs border border-acid/40 bg-acid/5 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="label text-acid">Need something to add?</div>
                  <p className="mt-2 text-bone">
                    Make it free with the{' '}
                    {tools
                      .map((t) => t.name)
                      .join(', ')
                      .replace(/, ([^,]*)$/, ' or $1')}
                    .
                  </p>
                </div>
                <ButtonLink href={`/tools/${tools[0].slug}`}>
                  Open {tools[0].name} <ArrowRight />
                </ButtonLink>
              </div>
            )}
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-28 border-t border-line pt-6" aria-labelledby="more-title">
            <div className="label flex items-center gap-3">
              <span className="text-acid">[ → ]</span> Keep going
            </div>
            <h2 id="more-title" className="display mt-4 text-5xl">
              Related guides
            </h2>
            <div className="mt-8 grid gap-3 md:grid-cols-3">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  href={`/guides/${r.slug}`}
                  className="group flex flex-col justify-between gap-8 rounded-xs border border-line p-5 transition-colors hover:border-line-2 hover:bg-ink-2"
                >
                  <span className="label flex items-center justify-between">
                    {r.app} · {r.minutes} min <ArrowRight className="text-mute group-hover:text-acid" />
                  </span>
                  <span className="font-semibold leading-snug group-hover:text-acid">{r.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </Container>
    </>
  );
}
