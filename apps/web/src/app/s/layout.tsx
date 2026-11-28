import type { Metadata, Viewport } from 'next';

/**
 * Hosted OBS browser sources: no site chrome, fully transparent page, never indexed.
 * The root layout paints the site's ink background on <html>/<body>; this overrides it for /s/* only.
 */
export const metadata: Metadata = {
  title: 'Browser source',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: 'no-referrer',
};

export const viewport: Viewport = { colorScheme: 'normal', themeColor: undefined };

const TRANSPARENT_CSS = `
html, body { background: transparent !important; color-scheme: normal !important; margin: 0; padding: 0; overflow: hidden !important; width: 100%; height: 100%; }
::-webkit-scrollbar { display: none; }
`;

export default function SourceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TRANSPARENT_CSS }} />
      {children}
    </>
  );
}
