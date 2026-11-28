import type { Metadata, Viewport } from 'next';
import './globals.css';
import { archivo, jetbrains } from './fonts';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}: stream overlays, screens and thumbnails`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { type: 'website', siteName: SITE.name, locale: 'en_US', images: [{ url: '/og.png', width: 1200, height: 630, alt: SITE.name }] },
  twitter: { card: 'summary_large_image', site: SITE.twitter },
  icons: { icon: [{ url: '/brand/favicon-64.png', type: 'image/png', sizes: '64x64' }], apple: '/brand/apple-touch-icon.png' },
};

export const viewport: Viewport = { themeColor: '#111110', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${archivo.variable} ${jetbrains.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
