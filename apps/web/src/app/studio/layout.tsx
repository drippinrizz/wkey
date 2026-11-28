import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: { default: 'Studio', template: '%s · Studio · WKeyClub' },
  robots: { index: false, follow: true },
};

export const viewport: Viewport = { themeColor: '#121214', width: 'device-width', initialScale: 1 };

/**
 * Full-screen shell for all /studio/** tools (no site header/footer). Chrome-less on purpose:
 * each tool renders its own top bar, and pages that scroll (widgets, media kit) keep scrolling.
 */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-ink">{children}</div>;
}
