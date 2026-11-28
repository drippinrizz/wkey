import { describe, it, expect } from 'vitest';
import {
  serializeJsonLd,
  clampDescription,
  pageMetadata,
  productJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
  howToJsonLd,
  softwareApplicationJsonLd,
  organizationJsonLd,
  websiteJsonLd,
  toAbsolute,
} from '@/lib/seo';
import { SITE } from '@/lib/site';
import { GUIDES } from '@/content/guides';
import { TOOLS } from '@/content/tools';
import { CATEGORY_CONTENT } from '@/content/categories';

describe('serializeJsonLd', () => {
  it('cannot break out of a <script> element', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>', note: 'a & b > c' });
    expect(out).not.toContain('<');
    expect(out).not.toContain('>');
    expect(out).not.toContain('&');
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>', note: 'a & b > c' });
  });
  it('escapes JS line separators', () => {
    const out = serializeJsonLd({ t: `a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c` });
    expect(out).toContain('\\u2028');
    expect(out).toContain('\\u2029');
    expect(JSON.parse(out).t).toBe(`a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c`);
  });
});

describe('clampDescription', () => {
  it('strips light markdown and collapses whitespace', () => {
    expect(clampDescription('**Bold** intro.\n\n- one\n- two')).toBe('Bold intro. one two');
  });
  it('cuts on a word boundary with an ellipsis', () => {
    const long = 'word '.repeat(80);
    const out = clampDescription(long, 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });
});

describe('pageMetadata', () => {
  it('sets canonical, OG and Twitter with a default image', () => {
    const m = pageMetadata({ title: 'Shop', description: 'Things', path: '/shop' });
    expect(m.alternates?.canonical).toBe('/shop');
    expect((m.openGraph as { url: string }).url).toBe('/shop');
    expect(JSON.stringify(m.openGraph)).toContain('/og.png');
    expect(m.robots).toBeUndefined();
    expect(pageMetadata({ title: 'x', description: 'y', path: '/x', noindex: true }).robots).toEqual({ index: false, follow: true });
  });
});

describe('JSON-LD builders', () => {
  it('builds a Product with an Offer', () => {
    const ld = productJsonLd({ name: 'Pack', slug: 'pack', description: 'Desc', priceCents: 1450, currency: 'usd', images: ['/previews/a.webp'], category: 'Stream Essentials' });
    expect(ld['@type']).toBe('Product');
    const offer = ld.offers as Record<string, unknown>;
    expect(offer.price).toBe('14.50');
    expect(offer.priceCurrency).toBe('USD');
    expect(offer.availability).toBe('https://schema.org/InStock');
    expect(offer.url).toBe(`${SITE.url}/products/pack`);
    expect(ld.image).toEqual([`${SITE.url}/previews/a.webp`]);
  });
  it('free products have price 0.00', () => {
    expect((productJsonLd({ name: 'F', slug: 'f', description: '', priceCents: 0, currency: 'usd', images: [] }).offers as { price: string }).price).toBe('0.00');
  });
  it('builds a BreadcrumbList with absolute URLs and positions', () => {
    const ld = breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Shop', path: '/shop' },
    ]);
    const items = ld.itemListElement as { position: number; item: string }[];
    expect(items.map((i) => i.position)).toEqual([1, 2]);
    expect(items[1].item).toBe(`${SITE.url}/shop`);
  });
  it('builds FAQPage, HowTo and SoftwareApplication', () => {
    const faq = faqJsonLd([{ q: 'Q?', a: 'A.' }]);
    expect((faq.mainEntity as { acceptedAnswer: { text: string } }[])[0].acceptedAnswer.text).toBe('A.');
    const how = howToJsonLd({ name: 'Do it', description: 'd', path: '/guides/x', totalTimeMinutes: 3, tools: ['OBS Studio'], steps: [{ name: 'One', text: 'First' }] });
    expect(how.totalTime).toBe('PT3M');
    expect((how.step as { position: number; url: string }[])[0]).toMatchObject({ position: 1, url: `${SITE.url}/guides/x#step-1` });
    const app = softwareApplicationJsonLd({ name: 'Tool', description: 'd', path: '/tools/t' });
    expect(app.operatingSystem).toBe('Web browser');
    expect((app.offers as { price: string }).price).toBe('0');
  });
  it('organization and website link up', () => {
    expect(websiteJsonLd().publisher).toEqual({ '@id': organizationJsonLd()['@id'] });
  });
  it('toAbsolute passes absolute URLs through', () => {
    expect(toAbsolute('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png');
    expect(toAbsolute('a.png')).toBe(`${SITE.url}/a.png`);
  });
});

describe('content integrity', () => {
  it('guides have steps and valid cross-links', () => {
    const slugs = new Set(GUIDES.map((g) => g.slug));
    expect(slugs.size).toBe(GUIDES.length);
    for (const g of ['obs-browser-source', 'obs-overlay', 'obs-stream-screens', 'obs-widgets', 'streamlabs', 'twitch-panels', 'kick-setup']) expect(slugs.has(g)).toBe(true);
    for (const g of GUIDES) {
      expect(g.steps.length).toBeGreaterThanOrEqual(3);
      for (const r of g.related) expect(slugs.has(r)).toBe(true);
      for (const t of g.toolSlugs) expect(TOOLS.some((x) => x.slug === t)).toBe(true);
    }
  });
  it('tools have FAQ, three steps and existing guides', () => {
    const guideSlugs = new Set(GUIDES.map((g) => g.slug));
    for (const t of TOOLS) {
      expect(t.steps).toHaveLength(3);
      expect(t.faq.length).toBeGreaterThanOrEqual(3);
      expect(t.metaDescription.length).toBeLessThanOrEqual(200);
      for (const g of t.guides) expect(guideSlugs.has(g)).toBe(true);
    }
  });
  it('category content links to real tools and guides', () => {
    for (const c of Object.values(CATEGORY_CONTENT)) {
      for (const t of c.tools) expect(TOOLS.some((x) => x.slug === t)).toBe(true);
      for (const g of c.guides) expect(GUIDES.some((x) => x.slug === g)).toBe(true);
    }
  });
});
