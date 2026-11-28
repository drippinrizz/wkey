/**
 * SEO helpers: per-page Metadata and schema.org JSON-LD builders.
 * Pure functions (no server imports) so they are unit-testable and usable anywhere.
 */
import type { Metadata } from 'next';
import { SITE, absoluteUrl } from './site';

export type JsonLd = Record<string, unknown>;

/**
 * Serialize JSON-LD for a <script type="application/ld+json"> tag.
 * Escapes characters that could close the script element or break parsing (`<`, `>`, `&`, U+2028/9).
 */
const LINE_SEP = String.fromCharCode(0x2028);
const PARA_SEP = String.fromCharCode(0x2029);

export function serializeJsonLd(data: JsonLd | JsonLd[]): string {
  // (line/paragraph separators handled with split/join: bundlers may inline them into regex literals)
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').split(LINE_SEP).join('\\u2028').split(PARA_SEP).join('\\u2029');
}

/** Absolute URL for a path or pass-through for an absolute URL. */
export function toAbsolute(urlOrPath: string): string {
  return /^https?:\/\//i.test(urlOrPath) ? urlOrPath : absoluteUrl(urlOrPath);
}

/** Collapse whitespace and trim to a search-snippet friendly length. */
export function clampDescription(text: string, max = 160): string {
  const clean = text
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:—-]+$/, '')}…`;
}

export interface PageMetaInput {
  title: string;
  description: string;
  /** canonical path, e.g. /shop/widgets */
  path: string;
  /** OG image (path or absolute); defaults to /og.png */
  image?: { url: string; alt?: string; width?: number; height?: number } | null;
  type?: 'website' | 'article';
  noindex?: boolean;
  /** use the title verbatim (skip the "· WKeyClub" template) */
  absoluteTitle?: boolean;
}

export function pageMetadata(input: PageMetaInput): Metadata {
  const description = clampDescription(input.description);
  const image = input.image ?? { url: '/og.png', width: 1200, height: 630, alt: SITE.name };
  const images = [{ url: image.url, width: image.width, height: image.height, alt: image.alt ?? input.title }];
  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description,
    alternates: { canonical: input.path },
    openGraph: {
      type: input.type ?? 'website',
      siteName: SITE.name,
      locale: 'en_US',
      url: input.path,
      title: input.title,
      description,
      images,
    },
    twitter: { card: 'summary_large_image', site: SITE.twitter, title: input.title, description, images: images.map((i) => i.url) },
    ...(input.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/* ------------------------------------------------------------------ JSON-LD builders */

const ORG_ID = () => `${SITE.url}/#organization`;

export function organizationJsonLd(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ID(),
    name: SITE.name,
    url: SITE.url,
    logo: absoluteUrl('/favicon.svg'),
    slogan: SITE.tagline,
    description: SITE.description,
    sameAs: [`https://x.com/${SITE.twitter.replace(/^@/, '')}`],
  };
}

export function websiteJsonLd(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE.url}/#website`,
    name: SITE.name,
    url: SITE.url,
    publisher: { '@id': ORG_ID() },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE.url}/shop?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function breadcrumbJsonLd(items: BreadcrumbItem[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: toAbsolute(it.path) })),
  };
}

export interface FaqItem {
  q: string;
  a: string;
}

export function faqJsonLd(items: FaqItem[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a } })),
  };
}

export interface ProductLdInput {
  name: string;
  slug: string;
  description: string;
  priceCents: number;
  currency: string;
  images: string[];
  category?: string | null;
  sku?: string;
  /** published products are always purchasable digital goods */
  available?: boolean;
  /** page path when the product does not live at /products/[slug] (e.g. /merch/[slug]) */
  path?: string;
}

export function productJsonLd(p: ProductLdInput): JsonLd {
  const url = absoluteUrl(p.path ?? `/products/${p.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: p.name,
    description: clampDescription(p.description, 500),
    sku: p.sku ?? p.slug,
    url,
    image: p.images.map(toAbsolute),
    ...(p.category ? { category: p.category } : {}),
    brand: { '@type': 'Brand', name: SITE.name },
    offers: {
      '@type': 'Offer',
      url,
      price: (p.priceCents / 100).toFixed(2),
      priceCurrency: p.currency.toUpperCase(),
      availability: p.available === false ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': ORG_ID() },
    },
  };
}

export interface HowToLdInput {
  name: string;
  description: string;
  path: string;
  totalTimeMinutes?: number;
  tools?: string[];
  steps: { name: string; text: string }[];
}

export function howToJsonLd(h: HowToLdInput): JsonLd {
  const url = absoluteUrl(h.path);
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: h.name,
    description: h.description,
    url,
    ...(h.totalTimeMinutes ? { totalTime: `PT${Math.round(h.totalTimeMinutes)}M` } : {}),
    ...(h.tools?.length ? { tool: h.tools.map((name) => ({ '@type': 'HowToTool', name })) } : {}),
    step: h.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.name, text: s.text, url: `${url}#step-${i + 1}` })),
  };
}

export interface SoftwareAppLdInput {
  name: string;
  description: string;
  path: string;
  category?: string;
  features?: string[];
  image?: string;
}

export function softwareApplicationJsonLd(a: SoftwareAppLdInput): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: a.name,
    description: a.description,
    url: absoluteUrl(a.path),
    applicationCategory: a.category ?? 'DesignApplication',
    operatingSystem: 'Web browser',
    ...(a.features?.length ? { featureList: a.features.join(', ') } : {}),
    ...(a.image ? { image: toAbsolute(a.image) } : {}),
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': ORG_ID() },
  };
}

export function itemListJsonLd(name: string, items: { name: string; path: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: toAbsolute(it.path) })),
  };
}
