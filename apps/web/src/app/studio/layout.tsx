import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: { default: 'Studio', template: '%s · Studio · WKeyClub' },
  robots: { index: false, follow: true },
};

export const viewport: Viewport = { themeColor: '#121214', width: 'device-width', initialScale: 1, maximumScale: 1 };

/** Full-screen creative tools: no site header/footer. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <div className="h-dvh overflow-hidden bg-ink">{children}</div>;
}
