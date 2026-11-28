import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/ui/primitives';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, ArrowRight } from '@/components/store/bits';
import { GUIDES } from '@/content/guides';

export const metadata: Metadata = pageMetadata({
  title: 'OBS, Streamlabs, Twitch & Kick Setup Guides for Overlays and Widgets',
  description: 'Step-by-step guides: add a browser source in OBS, set up a transparent overlay and webcam frame, Starting Soon scenes, countdown widgets, Streamlabs, Twitch panels and Kick.',
  path: '/guides',
});

export default function GuidesIndex() {
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/guides' },
  ];
  const apps = [...new Set(GUIDES.map((g) => g.app))];
  return (
    <Container className="pt-10 sm:pt-14">
      <JsonLdScript
        data={[
          breadcrumbJsonLd(crumbs),
          itemListJsonLd(
            'WKeyClub setup guides',
            GUIDES.map((g) => ({ name: g.title, path: `/guides/${g.slug}` })),
          ),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <div className="label flex items-center gap-3">
            <span className="text-acid">[ Guides ]</span> {GUIDES.length} guides · {apps.join(' · ')}
          </div>
          <h1 className="display mt-5 text-[clamp(4rem,13vw,11rem)]">
            Get it
            <br />
            <span className="text-acid">on stream</span>
          </h1>
        </div>
        <p className="text-lg leading-relaxed text-bone-2 lg:col-span-4">
          Short, numbered, no fluff. How to get your WKeyClub overlays, screens, widgets and panels into OBS, Streamlabs, Twitch and Kick — and how to fix things when they don’t show up.
        </p>
      </div>

      <ol className="mt-16 border-t border-line">
        {GUIDES.map((g, i) => (
          <li key={g.slug}>
            <Link href={`/guides/${g.slug}`} className="group grid grid-cols-[auto_1fr_auto] items-start gap-4 border-b border-line py-7 transition-colors hover:bg-ink-2 sm:items-center sm:gap-8">
              <span className="label w-10 pl-1 pt-1.5 text-mute-2 sm:w-16 sm:pl-3 sm:pt-0">{String(i + 1).padStart(2, '0')}</span>
              <span className="grid min-w-0 gap-2 lg:grid-cols-[1.3fr_1fr] lg:items-center lg:gap-10">
                <span className="text-xl font-bold leading-snug transition-colors group-hover:text-acid sm:text-2xl">{g.title}</span>
                <span className="text-sm text-mute">{g.description}</span>
              </span>
              <span className="label hidden shrink-0 items-center gap-3 pr-3 sm:flex">
                {g.app} · {g.minutes} min <ArrowRight className="text-mute group-hover:text-acid" />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </Container>
  );
}
