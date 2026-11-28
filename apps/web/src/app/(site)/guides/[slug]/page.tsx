import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { pageMetadata, breadcrumbJsonLd, howToJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs } from '@/components/store/bits';
import { inSentence } from '@/components/store/filters';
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

function joinOr(names: string[]) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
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
      <Container className="pt-8 sm:pt-10">
        <Breadcrumbs items={crumbs} />

        <div className="mt-6 grid gap-12 lg:grid-cols-12">
          <article className="min-w-0 lg:col-span-8">
            <header className="max-w-[68ch]">
              <h1 className="display text-[32px] sm:text-[44px]">{g.title}</h1>
              <p className="mt-3 text-[14px] text-mute">
                {g.app} · {g.minutes} min · {g.steps.length} steps · Updated <time dateTime={g.updated}>{fmtDate(g.updated)}</time>
              </p>
              <p className="mt-5 text-[17px] leading-relaxed text-bone-2">{g.intro}</p>
            </header>

            <section className="mt-8 max-w-[68ch] rounded-[8px] bg-ink-2 p-5" aria-labelledby="needs-title">
              <h2 id="needs-title" className="text-[15px] font-semibold">
                Before you start
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] text-bone-2 marker:text-mute-2">
                {g.needs.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </section>

            <ol className="mt-10 max-w-[68ch] space-y-10">
              {g.steps.map((s, i) => (
                <li key={s.name} id={`step-${i + 1}`} className="scroll-mt-24">
                  <h2 className="text-xl font-bold">
                    {i + 1}. {s.name}
                  </h2>
                  <p className="mt-2 leading-relaxed text-bone-2">{s.text}</p>
                  {s.settings && (
                    <table className="mt-4 w-full border-collapse text-left text-[14px]">
                      <thead>
                        <tr className="border-b border-line text-[13px] text-mute">
                          <th scope="col" className="py-2 pr-4 font-medium">
                            Setting
                          </th>
                          <th scope="col" className="py-2 font-medium">
                            Value
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.settings.map((x) => (
                          <tr key={x.label} className="border-b border-line align-top">
                            <th scope="row" className="w-[42%] py-2.5 pr-4 font-medium text-bone">
                              {x.label}
                            </th>
                            <td className="py-2.5 text-bone-2">{x.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </li>
              ))}
            </ol>

            {g.tips.length > 0 && (
              <section className="mt-14 max-w-[68ch]" aria-labelledby="tips-title">
                <h2 id="tips-title" className="display text-3xl">
                  Tips and fixes
                </h2>
                <div className="mt-5 space-y-5">
                  {g.tips.map((t) => (
                    <div key={t.title}>
                      <h3 className="font-semibold">{t.title}</h3>
                      <p className="mt-1 leading-relaxed text-bone-2">{t.body}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {tools.length > 0 && (
              <section className="mt-14 max-w-[68ch] rounded-[8px] bg-ink-2 p-6" aria-labelledby="make-title">
                <h2 id="make-title" className="text-[17px] font-semibold">
                  Need something to add?
                </h2>
                <p className="mt-1 text-bone-2">Make it for free with the {joinOr(tools.map((t) => inSentence(t.name)))}.</p>
                <ButtonLink href={`/tools/${tools[0].slug}`} variant="secondary" className="mt-4">
                  Open the {inSentence(tools[0].name)}
                </ButtonLink>
              </section>
            )}
          </article>

          <aside className="hidden lg:col-span-4 lg:block">
            <nav aria-label="Steps" className="sticky top-24">
              <h2 className="text-[14px] font-semibold text-bone-2">Steps</h2>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[14px] text-mute marker:text-mute-2">
                {g.steps.map((s, i) => (
                  <li key={s.name}>
                    <a href={`#step-${i + 1}`} className="hover:text-bone">
                      {s.name}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="mt-20 max-w-4xl" aria-labelledby="more-title">
            <h2 id="more-title" className="display text-3xl">
              Related guides
            </h2>
            <ul className="mt-5 border-t border-line">
              {related.map((r) => (
                <li key={r.slug} className="border-b border-line">
                  <Link href={`/guides/${r.slug}`} className="group flex flex-col gap-0.5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                    <span className="font-medium text-bone group-hover:underline group-hover:underline-offset-4">{r.title}</span>
                    <span className="shrink-0 text-[13px] text-mute">
                      {r.app}, {r.minutes} min
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}
