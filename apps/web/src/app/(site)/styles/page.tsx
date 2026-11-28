import type { Metadata } from 'next';
import Link from 'next/link';
import { STYLES } from '@wkey/templates';
import { Container } from '@/components/ui/primitives';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs } from '@/components/store/bits';
import { posterPalette } from '@/components/store/palette';
import { products } from '@/components/store/queries';
import { STYLE_COPY } from '@/content/styles';

export const metadata: Metadata = pageMetadata({
  title: 'Stream Overlay Styles — Tactical, Cyberpunk, Cozy, Retro Arcade & More',
  description:
    'Ten original design styles for stream overlays, screens, thumbnails and brand kits: tactical, minimalist, cyberpunk, retro arcade, competitive FPS, Japanese streetwear, vaporwave, clean professional, cozy and dark editorial.',
  path: '/styles',
});

export default async function StylesIndex() {
  const all = await products({ limit: 500 });
  const counts = new Map<string, number>();
  for (const p of all) if (p.style) counts.set(p.style, (counts.get(p.style) ?? 0) + 1);
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Styles', path: '/styles' },
  ];
  return (
    <Container className="pt-10 sm:pt-14">
      <JsonLdScript
        data={[
          breadcrumbJsonLd(crumbs),
          itemListJsonLd(
            'WKeyClub styles',
            STYLES.map((s) => ({ name: s.name, path: `/styles/${s.key}` })),
          ),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <div className="label flex items-center gap-3">
            <span className="text-acid">[ Styles ]</span> Ten design languages
          </div>
          <h1 className="display mt-5 text-[clamp(4rem,13vw,11rem)]">
            Pick a
            <br />
            <span className="text-acid">look</span>
          </h1>
        </div>
        <p className="text-lg leading-relaxed text-bone-2 lg:col-span-4">
          Every product belongs to one style, so your thumbnail, overlay, screens and media kit read as one brand. Your Brand Vault colors can override any palette.
        </p>
      </div>
      <ul className="mt-16 grid gap-4 sm:grid-cols-2">
        {STYLES.map((s, i) => {
          const pal = posterPalette(s.swatch);
          const n = counts.get(s.key) ?? 0;
          return (
            <li key={s.key}>
              <Link
                href={`/styles/${s.key}`}
                className="group relative flex min-h-64 flex-col justify-between overflow-hidden rounded-xs p-6 sm:min-h-72"
                style={{ background: pal.bg, color: pal.ink }}
              >
                <div className="flex items-start justify-between font-mono text-[11px] uppercase tracking-[0.14em]" style={{ color: pal.muted }}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <span>{n ? `${n} product${n === 1 ? '' : 's'}` : 'Templates'}</span>
                </div>
                <div className="relative">
                  <div className="display text-5xl transition-transform duration-300 group-hover:translate-x-1.5 sm:text-6xl">
                    {s.name.split(' ').map((w, j, arr) => (
                      <span key={j} className="block" style={j === arr.length - 1 ? { color: pal.accent } : undefined}>
                        {w}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 max-w-sm text-sm" style={{ color: pal.muted }}>
                    {STYLE_COPY[s.key]?.bestFor.join(' · ') ?? s.blurb}
                  </p>
                </div>
                <div className="absolute right-6 top-14 flex flex-col gap-1.5" aria-hidden>
                  {s.swatch.map((c) => (
                    <span key={c} className="size-6 rounded-full" style={{ background: c, outline: `1px solid ${pal.muted}` }} />
                  ))}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
