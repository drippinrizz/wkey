import type { MetadataRoute } from 'next';
import { STYLES } from '@wkey/templates';
import { absoluteUrl } from '@/lib/site';
import { products, storeCategories } from '@/components/store/queries';
import { toAbsolute } from '@/lib/seo';
import { listMarketProducts } from '@/server/market/catalog';
import { merchEnabled, merchProducts } from '@/server/merch';
import { TOOLS } from '@/content/tools';
import { GUIDES } from '@/content/guides';
import { LICENSE_UPDATED } from '@/content/licensing';

// read the live catalog on each request (cheap; cached by CDNs via headers if desired)
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Market and merch are optional surfaces: never let an outage there 500 the whole sitemap.
  const [list, categories, market, merch] = await Promise.all([
    products({ limit: 500 }),
    storeCategories(),
    listMarketProducts({ limit: 200 }).catch(() => []),
    merchEnabled() ? merchProducts().catch(() => []) : Promise.resolve([]),
  ]);
  const newest = list.reduce<Date | undefined>((d, p) => (!d || p.updatedAt > d ? p.updatedAt : d), undefined) ?? new Date();
  const marketNewest = market.reduce<Date | undefined>((d, m) => (!d || m.product.updatedAt > d ? m.product.updatedAt : d), undefined) ?? newest;
  const byCategory = new Map<string, Date>();
  const byStyle = new Map<string, Date>();
  for (const p of list) {
    if (p.categorySlug && (!byCategory.get(p.categorySlug) || p.updatedAt > byCategory.get(p.categorySlug)!)) byCategory.set(p.categorySlug, p.updatedAt);
    if (p.style && (!byStyle.get(p.style) || p.updatedAt > byStyle.get(p.style)!)) byStyle.set(p.style, p.updatedAt);
  }
  const contentDate = new Date(`${GUIDES[0]?.updated ?? LICENSE_UPDATED}T00:00:00Z`);

  return [
    { url: absoluteUrl('/'), lastModified: newest, changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/shop'), lastModified: newest, changeFrequency: 'daily', priority: 0.9 },
    { url: absoluteUrl('/shop?price=free'), lastModified: newest, changeFrequency: 'weekly', priority: 0.7 },
    ...categories.map((c) => ({ url: absoluteUrl(`/shop/${c.slug}`), lastModified: byCategory.get(c.slug) ?? newest, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...list.map((p) => ({
      url: absoluteUrl(`/products/${p.slug}`),
      lastModified: p.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: p.featured ? 0.8 : 0.7,
      images: p.media
        .filter((m) => m.kind === 'image')
        .map((m) => absoluteUrl(m.url))
        .slice(0, 5),
    })),
    { url: absoluteUrl('/market'), lastModified: marketNewest, changeFrequency: 'daily', priority: 0.8 },
    ...market.map((m) => ({
      url: absoluteUrl(`/products/${m.product.slug}`),
      lastModified: m.product.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
      images: m.product.media
        .filter((x) => x.kind === 'image')
        .map((x) => toAbsolute(x.url))
        .slice(0, 5),
    })),
    { url: absoluteUrl('/sell'), lastModified: contentDate, changeFrequency: 'monthly', priority: 0.5 },
    ...(merch.length
      ? [
          { url: absoluteUrl('/merch'), lastModified: newest, changeFrequency: 'weekly' as const, priority: 0.7 },
          ...merch.map((p) => ({
            url: absoluteUrl(`/merch/${p.slug}`),
            lastModified: newest,
            changeFrequency: 'weekly' as const,
            priority: 0.6,
            images: p.images.map((i) => i.url).slice(0, 5),
          })),
        ]
      : []),
    { url: absoluteUrl('/tools'), lastModified: contentDate, changeFrequency: 'monthly', priority: 0.8 },
    ...TOOLS.map((t) => ({ url: absoluteUrl(`/tools/${t.slug}`), lastModified: contentDate, changeFrequency: 'monthly' as const, priority: 0.8 })),
    { url: absoluteUrl('/guides'), lastModified: contentDate, changeFrequency: 'monthly', priority: 0.6 },
    ...GUIDES.map((g) => ({ url: absoluteUrl(`/guides/${g.slug}`), lastModified: new Date(`${g.updated}T00:00:00Z`), changeFrequency: 'monthly' as const, priority: 0.6 })),
    { url: absoluteUrl('/styles'), lastModified: newest, changeFrequency: 'weekly', priority: 0.6 },
    ...STYLES.map((s) => ({ url: absoluteUrl(`/styles/${s.key}`), lastModified: byStyle.get(s.key) ?? contentDate, changeFrequency: 'weekly' as const, priority: 0.6 })),
    { url: absoluteUrl('/licensing'), lastModified: new Date(`${LICENSE_UPDATED}T00:00:00Z`), changeFrequency: 'yearly', priority: 0.3 },
  ];
}
