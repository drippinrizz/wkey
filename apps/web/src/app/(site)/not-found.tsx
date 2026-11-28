import type { Metadata } from 'next';
import { NotFoundContent } from '@/components/store/not-found-content';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

/** notFound() inside storefront pages renders here, within the (site) layout (header + footer). */
export default function SiteNotFound() {
  return <NotFoundContent />;
}
