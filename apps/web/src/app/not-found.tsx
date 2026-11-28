import type { Metadata } from 'next';
import { SiteHeader } from '@/components/site/header';
import { SiteFooter } from '@/components/site/footer';
import { NotFoundContent } from '@/components/store/not-found-content';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

/** Unmatched URLs render outside the (site) layout, so this brings its own header and footer. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <NotFoundContent />
      </main>
      <SiteFooter />
    </>
  );
}
