import type { Metadata } from 'next';
import Link from 'next/link';
import { STYLES } from '@wkey/templates';
import { Container } from '@/components/ui/primitives';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs } from '@/components/store/bits';
import { ProductImage } from '@/components/store/product-image';
import { products } from '@/components/store/queries';

export const metadata: Metadata = pageMetadata({
  title: 'Stream overlay styles: tactical, cyberpunk, cozy, retro arcade and more',
  description:
    'Ten design styles for stream overlays, screens, thumbnails and brand kits: tactical, minimalist, cyberpunk, retro arcade, competitive FPS, Japanese streetwear, vaporwave, clean professional, cozy and dark editorial.',
  path: '/styles',
});

export default async function StylesIndex() {
  const all = await products({ limit: 500 });
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Styles', path: '/styles' },
  ];
  return (
    <Container className="pt-8 sm:pt-10">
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
      <div className="mt-6 max-w-2xl">
        <h1 className="display text-[40px] sm:text-[52px]">Styles</h1>
        <p className="mt-4 text-[17px] text-bone-2">
          Every product belongs to one of {STYLES.length} styles. Each style has thumbnails, stream screens, an overlay, closing cards and panels designed to match. Your brand vault colors can replace any palette.
        </p>
      </div>
      <ul className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {STYLES.map((s, i) => {
          const inStyle = all.filter((p) => p.style === s.key);
          const pick = inStyle.find((p) => p.kind === 'bundle') ?? inStyle.find((p) => p.featured) ?? inStyle[0];
          const img = pick?.media.find((m) => m.kind === 'image');
          return (
            <li key={s.key}>
              <Link href={`/styles/${s.key}`} className="group block">
                <div className="relative aspect-[16/10] overflow-hidden rounded-[6px] bg-ink-2">
                  <ProductImage src={img?.url} alt={img?.alt || `${s.name} templates`} name={s.name} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" preload={i < 3} />
                </div>
                <h2 className="mt-3 text-[17px] font-semibold group-hover:underline group-hover:underline-offset-4">{s.name}</h2>
                <p className="mt-0.5 text-[14px] text-mute">{s.blurb}</p>
                {inStyle.length > 0 && (
                  <p className="mt-0.5 text-[13px] text-mute-2">
                    {inStyle.length} {inStyle.length === 1 ? 'product' : 'products'}
                  </p>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
