import type { Metadata } from 'next';
import Link from 'next/link';
import { previewPath } from '@wkey/templates';
import { Container } from '@/components/ui/primitives';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs } from '@/components/store/bits';
import { UtmCapture } from '@/components/store/utm-capture';
import { ProductImage } from '@/components/store/product-image';
import { inSentence } from '@/components/store/filters';
import { templateName, TRANSPARENT_KINDS } from '@/components/store/files';
import { templates } from '@/components/store/queries';
import { TOOLS } from '@/content/tools';
import { GUIDES } from '@/content/guides';

export const metadata: Metadata = pageMetadata({
  title: 'Free tools for streamers: thumbnails, stream screens, OBS overlays, widgets and media kits',
  description:
    'Free browser tools for streamers: YouTube thumbnail maker, Starting Soon screen generator, closing cards, OBS overlay builder, countdown and goal widgets, sponsorship decks, media kits and Twitch panels.',
  path: '/tools',
});

export default async function ToolsIndex() {
  const all = await templates();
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
      <Container className="pt-8 sm:pt-10">
        <Breadcrumbs items={crumbs} />
        <div className="mt-6 max-w-2xl">
          <h1 className="display text-[40px] sm:text-[52px]">Free tools</h1>
          <p className="mt-4 text-[17px] text-bone-2">
            Every tool runs in your browser and is free to use. Make an account to save your projects and download them.
          </p>
        </div>

        <ul className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((t, i) => {
            const list = all.filter((x) => (t.kinds as string[]).includes(x.kind));
            const main = list.filter((x) => x.kind === t.kinds[0]);
            const cover = main.find((x) => x.tier === 'free') ?? main[0] ?? list[0];
            return (
              <li key={t.slug}>
                <Link href={`/tools/${t.slug}`} className="group block">
                  <div className={`relative aspect-[16/10] overflow-hidden rounded-[6px] ${cover && TRANSPARENT_KINDS.has(cover.kind) ? 'checker' : 'bg-ink-2'}`}>
                    <ProductImage
                      src={cover ? cover.previewUrl || previewPath(cover.id) : null}
                      alt={cover ? `${templateName(cover.name)}, made with the ${inSentence(t.name)}` : t.name}
                      name={t.name}
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      preload={i < 3}
                    />
                  </div>
                  <h2 className="mt-3 text-[17px] font-semibold group-hover:underline group-hover:underline-offset-4">{t.name}</h2>
                  <p className="mt-0.5 text-[14px] text-mute">{t.makes}</p>
                  {list.length > 0 && (
                    <p className="mt-0.5 text-[13px] text-mute-2">
                      {list.length} {list.length === 1 ? 'template' : 'templates'}
                    </p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <section className="mt-20 grid gap-10 lg:grid-cols-12" aria-labelledby="guides-title">
          <div className="lg:col-span-4">
            <h2 id="guides-title" className="display text-3xl">
              Setup guides
            </h2>
            <p className="mt-3 max-w-sm text-bone-2">Step-by-step instructions for OBS Studio, Streamlabs, Twitch and Kick.</p>
          </div>
          <ul className="grid gap-x-10 sm:grid-cols-2 lg:col-span-8">
            {GUIDES.map((g) => (
              <li key={g.slug} className="border-t border-line py-4">
                <Link href={`/guides/${g.slug}`} className="group block">
                  <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{g.title}</span>
                  <span className="mt-1 block text-[14px] text-mute">
                    {g.app}, {g.minutes} min
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </Container>
    </>
  );
}
