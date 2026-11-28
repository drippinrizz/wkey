import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/ui/primitives';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs } from '@/components/store/bits';
import { GUIDES } from '@/content/guides';

export const metadata: Metadata = pageMetadata({
  title: 'OBS, Streamlabs, Twitch and Kick setup guides for overlays and widgets',
  description:
    'Step-by-step guides: add a browser source in OBS, set up a transparent overlay and webcam frame, Starting Soon scenes, countdown widgets, Streamlabs, Twitch panels and Kick.',
  path: '/guides',
});

export default function GuidesIndex() {
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/guides' },
  ];
  return (
    <Container className="pt-8 sm:pt-10">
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
      <div className="mt-6 max-w-2xl">
        <h1 className="display text-[40px] sm:text-[52px]">Setup guides</h1>
        <p className="mt-4 text-[17px] text-bone-2">
          How to add your WKeyClub overlays, stream screens, widgets and panels to OBS Studio, Streamlabs, Twitch and Kick, and what to check when something doesn’t show up.
        </p>
      </div>

      <ul className="mt-10 max-w-4xl border-t border-line">
        {GUIDES.map((g) => (
          <li key={g.slug} className="border-b border-line">
            <Link href={`/guides/${g.slug}`} className="group grid gap-1 py-5 sm:grid-cols-[1fr_auto] sm:gap-8">
              <span>
                <span className="block text-[17px] font-semibold leading-snug text-bone group-hover:underline group-hover:underline-offset-4">{g.title}</span>
                <span className="mt-1 block text-[15px] text-mute">{g.description}</span>
              </span>
              <span className="text-[14px] text-mute sm:pt-0.5 sm:text-right">
                {g.app}, {g.minutes} min
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
