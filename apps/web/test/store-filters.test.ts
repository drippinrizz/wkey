import { describe, it, expect } from 'vitest';
import { parseShopFilters, shopHref, toProductQuery, activeFilterCount, kindLabel } from '@/components/store/filters';
import { parseLightMarkdown, parseInline } from '@/components/store/markdown';
import { posterPalette, contrast } from '@/components/store/palette';
import { sanitizeHandle, buildDemoBrand } from '@/components/store/brand-demo';
import { discountPercent } from '@/components/store/product-card';

describe('parseShopFilters', () => {
  it('accepts known values and drops unknown ones', () => {
    const f = parseShopFilters({ style: 'Cyberpunk', kind: 'bundle', price: 'free', sort: 'price-asc', q: '  neon  ' });
    expect(f).toEqual({ style: 'cyberpunk', kind: 'bundle', price: 'free', sort: 'price-asc', q: 'neon' });
    expect(parseShopFilters({ style: 'nope', kind: 'x', price: 'cheap', sort: 'random' })).toEqual({ sort: 'featured' });
  });
  it('takes the first value of repeated params and limits search length', () => {
    expect(parseShopFilters({ style: ['tactical', 'cozy'] }).style).toBe('tactical');
    expect(parseShopFilters({ q: 'x'.repeat(200) }).q).toHaveLength(60);
  });
  it('validates categories against the known list', () => {
    expect(parseShopFilters({ category: 'widgets' }, { categories: ['widgets'] }).category).toBe('widgets');
    expect(parseShopFilters({ category: 'hacks' }, { categories: ['widgets'] }).category).toBeUndefined();
    expect(parseShopFilters({ category: '../etc' }).category).toBeUndefined();
  });
  it('maps to the catalog query', () => {
    expect(toProductQuery({ sort: 'newest', price: 'paid' })).toMatchObject({ free: false, sort: 'newest' });
    expect(toProductQuery({ sort: 'featured', price: 'free' }).free).toBe(true);
    expect(toProductQuery({ sort: 'featured' }).free).toBeUndefined();
  });
  it('counts active filters', () => {
    expect(activeFilterCount({ sort: 'newest' })).toBe(0);
    expect(activeFilterCount({ sort: 'featured', category: 'widgets', style: 'cozy' })).toBe(2);
    expect(activeFilterCount({ sort: 'featured', category: 'widgets', style: 'cozy' }, { ignoreCategory: true })).toBe(1);
  });
});

describe('shopHref', () => {
  it('builds stable, shareable URLs', () => {
    expect(shopHref('/shop', { sort: 'featured' }, { style: 'cozy' })).toBe('/shop?style=cozy');
    expect(shopHref('/shop', { sort: 'price-asc', style: 'cozy', price: 'free' })).toBe('/shop?style=cozy&price=free&sort=price-asc');
  });
  it('removes keys patched to undefined', () => {
    expect(shopHref('/shop', { sort: 'featured', style: 'cozy', kind: 'widget' }, { style: undefined })).toBe('/shop?kind=widget');
  });
  it('moves category into the path', () => {
    expect(shopHref('/shop', { sort: 'featured', style: 'cozy' }, { category: 'widgets' })).toBe('/shop/widgets?style=cozy');
    expect(shopHref('/shop/widgets', { sort: 'featured', category: 'widgets', price: 'free' })).toBe('/shop/widgets?price=free');
    expect(shopHref('/shop/widgets', { sort: 'featured', category: 'widgets' }, { category: undefined })).toBe('/shop');
  });
  it('encodes search terms', () => {
    expect(shopHref('/shop', { sort: 'featured', q: 'brb & chill' })).toBe('/shop?q=brb+%26+chill');
  });
  it('labels kinds', () => {
    expect(kindLabel('template_pack')).toBe('Template pack');
    expect(kindLabel('mystery_box')).toBe('mystery box');
  });
});

describe('light markdown', () => {
  it('parses paragraphs, bold and lists', () => {
    const blocks = parseLightMarkdown('Intro line\ncontinues.\n\n**Six screens.** One system.\n\n- one\n- **two**\n\n## Heading');
    expect(blocks).toEqual([
      { type: 'p', content: [{ text: 'Intro line continues.', bold: false }] },
      { type: 'p', content: [{ text: 'Six screens.', bold: true }, { text: ' One system.', bold: false }] },
      { type: 'ul', items: [[{ text: 'one', bold: false }], [{ text: 'two', bold: true }]] },
      { type: 'h', content: [{ text: 'Heading', bold: false }] },
    ]);
  });
  it('treats HTML as plain text', () => {
    expect(parseInline('<img src=x onerror=alert(1)>')).toEqual([{ text: '<img src=x onerror=alert(1)>', bold: false }]);
  });
  it('handles empty input', () => {
    expect(parseLightMarkdown('')).toEqual([]);
  });
});

describe('poster palette', () => {
  it('picks a readable ink for light and dark swatches', () => {
    const light = posterPalette(['#F4F3EF', '#111111', '#C6FF3D']);
    expect(light.ink).toBe('#111111');
    expect(light.dark).toBe(false);
    // acid on near-white is unreadable, so the accent falls back to the ink
    expect(light.accent).toBe('#111111');
    const dark = posterPalette(['#0A0614', '#FF2E88', '#2EF2FF']);
    expect(contrast(dark.ink, dark.bg)).toBeGreaterThan(4.5);
    expect(dark.dark).toBe(true);
  });
});

describe('homepage brand demo', () => {
  it('sanitizes handles to the Brand Vault charset', () => {
    expect(sanitizeHandle('@@Night Owl!_tv')).toBe('NightOwl_tv');
    expect(sanitizeHandle('x'.repeat(40))).toHaveLength(24);
  });
  it('builds a valid brand profile and rejects bad colors', () => {
    const b = buildDemoBrand('@nightowl', '#FF4D2E');
    expect(b.handle).toBe('nightowl');
    expect(b.colors.primary).toBe('#FF4D2E');
    expect(buildDemoBrand('', 'red').colors.primary).toBe('#C6FF3D');
  });
  it('computes discount percentages', () => {
    expect(discountPercent(1400, 1900)).toBe(26);
    expect(discountPercent(1400, null)).toBe(0);
    expect(discountPercent(1900, 1400)).toBe(0);
  });
});
