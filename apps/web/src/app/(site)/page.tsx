import Link from 'next/link';
import type { Metadata } from 'next';
import { Container } from '@/components/ui/primitives';
import { SITE } from '@/lib/site';
import { pageMetadata, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { UtmCapture } from '@/components/store/utm-capture';
import { BuddyHero } from '@/components/buddy/hero';
import { HowItWorks, CoHost, Pricing } from '@/components/site/home-sections';

export const metadata: Metadata = pageMetadata({
  title: `${SITE.name}: the AI buddy that lives on your stream`,
  absoluteTitle: true,
  description: SITE.description,
  path: '/',
});

export default function Home() {
  return (
    <>
      <JsonLdScript data={[organizationJsonLd(), websiteJsonLd()]} />
      <UtmCapture />

      {/* hero: the acid field, the W drip, the keycap wordmark, and the live buddy on stage */}
      <BuddyHero />

      <HowItWorks />
      <CoHost />
      <Pricing />

      {/* merch */}
      <Container className="mb-8 mt-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[6px] bg-[url(/home/ink.webp)] bg-cover bg-center p-8 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] sm:flex-row sm:items-center">
          <div>
            <h2 className="display text-2xl sm:text-3xl">The merch stays</h2>
            <p className="mt-2 max-w-xl text-[14px] text-bone-2">W key forever. Shirts, caps and keycaps from the club.</p>
          </div>
          <Link href="/merch" className="inline-flex h-11 items-center rounded-[8px] bg-bone px-5 text-[15px] font-bold text-ink transition-colors hover:bg-bone-2">
            Browse merch
          </Link>
        </div>
      </Container>
    </>
  );
}
