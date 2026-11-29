import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

/** Two public pages since the pivot: the landing page and merch. Everything else is behind sign-in. */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: absoluteUrl('/'), lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/merch'), lastModified: now, changeFrequency: 'weekly', priority: 0.6 },
  ];
}
