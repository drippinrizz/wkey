import { SiteHeader } from '@/components/site/header';
import { SiteFooter } from '@/components/site/footer';
import { GoogleAnalytics } from '@/components/site/google-analytics';
import { WelcomeCrate } from '@/components/store/welcome-crate';
import { SurfaceTheme } from '@/components/site/surface-theme';

// Set the inverse surface before first paint on hard loads (every route except the homepage) so inner
// pages never flash the home theme. SurfaceTheme keeps it in sync across soft client navigations.
const SURFACE_INIT = `(function(){try{var e=document.documentElement;if(location.pathname==='/')e.removeAttribute('data-surface');else e.setAttribute('data-surface','inverse');}catch(_){}})();`;

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SURFACE_INIT }} />
      <SurfaceTheme />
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
