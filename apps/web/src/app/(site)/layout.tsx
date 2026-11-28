import { SiteHeader } from '@/components/site/header';
import { SiteFooter } from '@/components/site/footer';
import { GoogleAnalytics } from '@/components/site/google-analytics';
import { WelcomeCrate } from '@/components/store/welcome-crate';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-acid focus:px-3 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
      <WelcomeCrate />
      <GoogleAnalytics />
    </>
  );
}
