import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { fontFaceCss } from '@wkey/templates';
import { getPublishedKitBySlug, kitBrand, kitPublicUrl } from '@/server/media-kits';
import { buildKitView } from '@/lib/media-kit/present';
import { kitTheme } from '@/lib/media-kit/theme';
import { KitDocument } from '@/components/media-kit/kit-document';
import { KeycapMark } from '@/components/site/logo';
import { SITE } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) => getPublishedKitBySlug(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const kit = await load(slug);
  if (!kit) return { title: 'Media kit not found', robots: { index: false, follow: false } };
  const id = kit.data.identity;
  const name = id.displayName || (id.handle ? `@${id.handle}` : 'Creator');
  const title = `${name} — Media kit`;
  const description = id.tagline || (id.bio ? id.bio.slice(0, 155) : `Audience, platforms and sponsorship rates for ${name}.`);
  const url = kitPublicUrl(kit.slug);
  return {
    title: { absolute: `${title} · ${SITE.name}` },
    description,
    alternates: { canonical: url },
    // private by default; indexed only when the creator opts in
    robots: kit.data.indexable ? { index: true, follow: true } : { index: false, follow: false, googleBot: { index: false, follow: false } },
    openGraph: { type: 'profile', title, description, url, siteName: SITE.name, ...(id.handle ? { username: id.handle } : {}) },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PublicKitPage({ params }: Props) {
  const { slug } = await params;
  const kit = await load(slug);
  if (!kit) notFound();
  const brand = await kitBrand(kit.ownerId);
  const view = buildKitView(kit.data, { updatedAt: kit.updatedAt, imageUrl: kit.imageUrl });
  const theme = kitTheme(kit.data.layout, brand);
  const btn = 'inline-flex h-10 items-center gap-2 border px-4 text-[11px] uppercase tracking-[0.14em] transition-opacity hover:opacity-80';
  const mono = { fontFamily: '"JetBrains Mono", ui-monospace, monospace' };
  const onHeader = theme.headerBand ? theme.onHeader : theme.fg;

  return (
    <div className="min-h-dvh" style={{ background: theme.bg }}>
      <style dangerouslySetInnerHTML={{ __html: fontFaceCss('/fonts') }} />
      <div className="mx-auto max-w-[1100px]">
        <KitDocument
          kit={view}
          theme={theme}
          actions={
            <>
              <a href={`/api/media-kits/${kit.id}/pdf?download=1`} className={btn} style={{ ...mono, background: theme.accent, color: theme.onAccent, borderColor: theme.accent }}>
                Download PDF
              </a>
              {view.rates && (
                <a href={`/api/media-kits/${kit.id}/pdf?variant=rate-card&download=1`} className={btn} style={{ ...mono, color: onHeader, borderColor: theme.headerBand ? theme.headerMuted : theme.line }}>
                  Rate card PDF
                </a>
              )}
              {view.contact?.email && (
                <a href={`mailto:${view.contact.email}`} className={btn} style={{ ...mono, color: onHeader, borderColor: theme.headerBand ? theme.headerMuted : theme.line }}>
                  Contact
                </a>
              )}
            </>
          }
        />
      </div>
      <div className="border-t" style={{ borderColor: theme.line }}>
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 px-5 py-5 sm:px-10 lg:px-14" style={{ color: theme.muted }}>
          <Link href="/tools/media-kit" className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] hover:opacity-80" style={mono}>
            <KeycapMark size={18} /> Made with WKeyClub
          </Link>
          <span className="hidden text-[11px] uppercase tracking-[0.14em] sm:inline" style={mono}>
            Stats are self-reported
          </span>
        </div>
      </div>
    </div>
  );
}
