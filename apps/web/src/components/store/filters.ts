/**
 * Shop filter parsing + URL building. Pure (no server imports) so filters are
 * server-rendered as plain links: every filtered view has a shareable, crawlable URL.
 */
import { STYLES, type ProductKind } from '@wkey/templates';

export const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price ↑' },
  { value: 'price-desc', label: 'Price ↓' },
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

export interface ShopFilters {
  category?: string;
  style?: string;
  kind?: ProductKind;
  price?: PriceKey;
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
  return [opts.ignoreCategory ? undefined : f.category, f.style, f.kind, f.price, f.q].filter(Boolean).length;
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
  if (next.sort && next.sort !== 'featured') sp.set('sort', next.sort);
  const qs = sp.toString();
  return qs ? `${path}?${qs}` : path;
}

export function kindLabel(kind: string): string {
  return KINDS.find((k) => k.value === kind)?.label ?? kind.replace(/_/g, ' ');
}
