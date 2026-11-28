/**
 * Shop filter parsing + URL building. Pure (no server imports) so filters are
 * server-rendered as plain links: every filtered view has a shareable, crawlable URL.
 */
import { STYLES, type ProductKind } from '@wkey/templates';
import { RARITY, RARITY_ORDER, isRarityTier, type RarityTier } from '@/lib/rarity';

export const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price, low to high' },
  { value: 'price-desc', label: 'Price, high to low' },
] as const;
export type SortKey = (typeof SORTS)[number]['value'];

export const KINDS: { value: ProductKind; label: string; plural: string }[] = [
  { value: 'template_pack', label: 'Template pack', plural: 'Template packs' },
  { value: 'template', label: 'Template', plural: 'Templates' },
  { value: 'asset_pack', label: 'Asset pack', plural: 'Asset packs' },
  { value: 'widget', label: 'Widget', plural: 'Widgets' },
  { value: 'document', label: 'Document', plural: 'Documents' },
  { value: 'bundle', label: 'Bundle', plural: 'Bundles' },
];

export const PRICES = [
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
] as const;
export type PriceKey = (typeof PRICES)[number]['value'];

/** Rarity tiers as shop filter options (low → high), labels from the rarity model. */
export const RARITIES: { value: RarityTier; label: string }[] = RARITY_ORDER.map((tier) => ({ value: tier, label: RARITY[tier].label }));

export interface ShopFilters {
  category?: string;
  style?: string;
  kind?: ProductKind;
  price?: PriceKey;
  rarity?: RarityTier;
  sort: SortKey;
  q?: string;
}

type RawParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  const t = s?.trim();
  return t ? t : undefined;
}

const STYLE_KEYS = new Set<string>(STYLES.map((s) => s.key));
const KIND_KEYS = new Set<string>(KINDS.map((k) => k.value));
const SORT_KEYS = new Set<string>(SORTS.map((s) => s.value));

/** Parse untrusted searchParams into a validated filter set. Unknown values are dropped. */
export function parseShopFilters(params: RawParams, opts: { categories?: string[] } = {}): ShopFilters {
  const out: ShopFilters = { sort: 'featured' };
  const category = first(params.category)?.toLowerCase();
  if (category && /^[a-z0-9-]{1,60}$/.test(category) && (!opts.categories || opts.categories.includes(category))) out.category = category;
  const style = first(params.style)?.toLowerCase();
  if (style && STYLE_KEYS.has(style)) out.style = style;
  const kind = first(params.kind)?.toLowerCase();
  if (kind && KIND_KEYS.has(kind)) out.kind = kind as ProductKind;
  const price = first(params.price)?.toLowerCase();
  if (price === 'free' || price === 'paid') out.price = price;
  const rarity = first(params.rarity)?.toLowerCase();
  if (isRarityTier(rarity)) out.rarity = rarity;
  const sort = first(params.sort)?.toLowerCase();
  if (sort && SORT_KEYS.has(sort)) out.sort = sort as SortKey;
  const q = first(params.q);
  if (q) out.q = q.slice(0, 60);
  return out;
}

/** Filters → listProducts() query. */
export function toProductQuery(f: ShopFilters) {
  return {
    category: f.category,
    style: f.style,
    kind: f.kind,
    free: f.price === 'free' ? true : f.price === 'paid' ? false : undefined,
    sort: f.sort,
    search: f.q,
  };
}

/** Number of active narrowing filters (sort and category-in-path excluded). */
export function activeFilterCount(f: ShopFilters, opts: { ignoreCategory?: boolean } = {}): number {
  return [opts.ignoreCategory ? undefined : f.category, f.style, f.kind, f.price, f.rarity, f.q].filter(Boolean).length;
}

/**
 * Build a shop URL from filters with one change applied. `basePath` is /shop or /shop/<category>;
 * when basePath already encodes the category, it is not repeated in the query.
 * Pass `undefined` in the patch to remove a key. Keys are emitted in a stable order.
 */
export function shopHref(basePath: string, current: ShopFilters, patch: Partial<ShopFilters> = {}): string {
  const next: ShopFilters = { ...current, ...patch };
  let path = basePath;
  // a category change from /shop/<x> navigates to the new category path
  if ('category' in patch && basePath.startsWith('/shop')) {
    path = next.category ? `/shop/${next.category}` : '/shop';
  }
  const inPath = path !== '/shop';
  const sp = new URLSearchParams();
  if (!inPath && next.category) sp.set('category', next.category);
  if (next.q) sp.set('q', next.q);
  if (next.style) sp.set('style', next.style);
  if (next.kind) sp.set('kind', next.kind);
  if (next.price) sp.set('price', next.price);
  if (next.rarity) sp.set('rarity', next.rarity);
  if (next.sort && next.sort !== 'featured') sp.set('sort', next.sort);
  const qs = sp.toString();
  return qs ? `${path}?${qs}` : path;
}

export function kindLabel(kind: string): string {
  return KINDS.find((k) => k.value === kind)?.label ?? kind.replace(/_/g, ' ');
}

/**
 * Plain-language names for the shop categories, matching the homepage and footer.
 * The DB names ("Stream Essentials") stay in admin and JSON-LD; the storefront shows these.
 */
export const CATEGORY_NAMES: Record<string, string> = {
  'stream-essentials': 'Overlays and stream screens',
  'content-creation': 'Thumbnails and end cards',
  'creator-branding': 'Brand kits',
  business: 'Sponsorship and media kits',
  widgets: 'OBS widgets',
};

/** One plain line per category: what is in it. */
export const CATEGORY_LINES: Record<string, string> = {
  'stream-essentials': 'Webcam frames, full overlays, Starting Soon and BRB screens, and Twitch panels.',
  'content-creation': 'YouTube thumbnails, closing cards in 16:9, 9:16 and 1:1, and channel banners.',
  'creator-branding': 'Every template in one style, sold together for less than buying each pack.',
  business: 'Media kits, rate cards, sponsorship decks and campaign reports you export as PDF.',
  widgets: 'Countdowns, goal bars, tickers and timers you add to OBS as a browser source.',
};

/** Lower-case a sentence-case name for use mid-sentence, keeping acronyms ("OBS widgets"). */
export function inSentence(name: string): string {
  if (!name || /^[A-Z0-9]{2}/.test(name)) return name;
  return name.charAt(0).toLowerCase() + name.slice(1);
}

export function categoryLabel(slug: string | null | undefined, fallback = ''): string {
  return (slug && CATEGORY_NAMES[slug]) || fallback;
}

const PLATFORM_NAMES: Record<string, string> = {
  obs: 'OBS Studio',
  twitch: 'Twitch',
  kick: 'Kick',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  reels: 'Instagram Reels',
  shorts: 'YouTube Shorts',
  x: 'X',
  'twitch-clips': 'Twitch clips',
};

export function platformLabel(key: string): string {
  return PLATFORM_NAMES[key] ?? key;
}
