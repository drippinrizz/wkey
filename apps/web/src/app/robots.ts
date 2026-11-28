import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

/** Private and app-only areas stay out of the index; storefront, tools, guides and styles are crawlable. */
const ROBOTS_DISALLOW = ['/studio', '/admin', '/api', '/s/', '/library', '/account', '/checkout', '/projects', '/brand', '/cart', '/login', '/dev', '/auth'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ROBOTS_DISALLOW }],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
