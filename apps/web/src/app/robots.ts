import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

/** Private and app-only areas stay out of the index; storefront, tools, guides and styles are crawlable. */
const ROBOTS_DISALLOW = ['/admin', '/api', '/s/', '/account', '/buddy', '/credits', '/login', '/auth'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ROBOTS_DISALLOW }],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
