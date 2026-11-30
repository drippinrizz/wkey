import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { pageMetadata, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { UtmCapture } from '@/components/store/utm-capture';
import { BuddyHero } from '@/components/buddy/hero';
import { KeyReveal } from '@/components/site/key-reveal';
import { SetupBook } from '@/components/site/setup-book';
import { Pricing, Merch } from '@/components/site/home-sections';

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

      <KeyReveal />
      <SetupBook />
      <Pricing />

      <Merch />
    </>
  );
}
