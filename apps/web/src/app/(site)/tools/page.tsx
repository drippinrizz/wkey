import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/ui/primitives';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, ArrowUpRight, ArrowRight } from '@/components/store/bits';
import { UtmCapture } from '@/components/store/utm-capture';
import { templates } from '@/components/store/queries';
import { TOOLS } from '@/content/tools';
import { GUIDES } from '@/content/guides';
import { cn } from '@/lib/cn';

export const metadata: Metadata = pageMetadata({
  title: 'Free Streamer Tools — Thumbnail Maker, Stream Screens, OBS Overlays, Widgets & Media Kits',
  description:
    'Seven free browser tools for streamers: YouTube thumbnail maker, Starting Soon screen generator, closing cards, OBS overlay builder, countdown and goal widgets, media kits and Twitch panels.',
  path: '/tools',
});

const HOVER: Record<string, string> = { acid: 'group-hover:text-acid', signal: 'group-hover:text-signal', cobalt: 'group-hover:text-cobalt', bubble: 'group-hover:text-bubble' };

export default async function ToolsIndex() {
  const all = await templates();
  const counts = new Map<string, number>();
  for (const t of all) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Free tools', path: '/tools' },
  ];
  return (
    <>
      <UtmCapture />
      <JsonLdScript
        data={[
          breadcrumbJsonLd(crumbs),
          itemListJsonLd(
            'WKeyClub free tools',
            TOOLS.map((t) => ({ name: t.name, path: `/tools/${t.slug}` })),
          ),
        ]}
      />
      <Container className="pt-10 sm:pt-14">
        <Breadcrumbs items={crumbs} />
        <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <div className="label flex items-center gap-3">
              <span className="text-acid">[ Tools ]</span> Seven generators, zero installs
            </div>
            <h1 className="display mt-5 text-[clamp(4rem,13vw,11rem)]">
              Free tools
              <br />
              <span className="text-acid">for streamers</span>
            </h1>
          </div>
          <p className="text-lg leading-relaxed text-bone-2 lg:col-span-4">
            Thumbnails, stream screens, overlays, widgets, media kits and channel graphics — all in your browser, all reading from one Brand Vault. Free templates export clean, forever.
          </p>
        </div>

        <ol className="mt-16 border-t border-line">
          {TOOLS.map((t, i) => {
            const n = t.kinds.reduce((s, k) => s + (counts.get(k) ?? 0), 0);
            return (
              <li key={t.slug}>
                <Link href={`/tools/${t.slug}`} className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-line py-7 transition-colors hover:bg-ink-2 sm:gap-8 sm:py-9">
                  <span className="label w-10 pl-1 text-mute-2 sm:w-16 sm:pl-3">{String(i + 1).padStart(2, '0')}</span>
                  <span className="grid min-w-0 gap-2 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-10">
                    <span className={cn('display block text-4xl transition-colors sm:text-6xl', HOVER[t.accent])}>{t.name}</span>
                    <span className="block text-sm text-mute sm:text-base">
                      {t.makes}
                      {n > 0 && (
                        <span className="label ml-3 text-mute-2">
                          {n} {n === 1 ? 'template' : 'templates'}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="grid size-10 place-items-center rounded-full border border-line-2 transition-colors group-hover:border-acid group-hover:bg-acid group-hover:text-acid-ink sm:mr-3 sm:size-12">
                    <ArrowUpRight />
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        <section className="mt-28 grid gap-10 lg:grid-cols-12" aria-labelledby="guides-title">
          <div className="lg:col-span-4">
            <div className="label flex items-center gap-3">
              <span className="text-acid">[ + ]</span> Setup help
            </div>
            <h2 id="guides-title" className="display mt-4 text-5xl sm:text-6xl">
              Get it into OBS
            </h2>
            <p className="mt-4 max-w-sm text-mute">Short, numbered guides for OBS Studio, Streamlabs, Twitch and Kick.</p>
          </div>
          <div className="grid gap-px border border-line bg-line sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2 lg:col-span-8">
            {GUIDES.map((g) => (
              <Link key={g.slug} href={`/guides/${g.slug}`} className="group flex flex-col justify-between gap-6 bg-ink p-5 hover:bg-ink-2">
                <span className="label flex items-center justify-between">
                  {g.app} · {g.minutes} min <ArrowRight className="text-mute group-hover:text-acid" />
                </span>
                <span className="font-semibold leading-snug group-hover:text-acid">{g.title}</span>
              </Link>
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}
