import 'server-only';

/**
 * Club merch, sold through Fourthwall as a headless backend (Storefront API).
 * Product data and carts come from Fourthwall; customers only leave wkeyclub.com for the
 * payment step, on Fourthwall's hosted checkout (connect a custom domain such as
 * checkout.wkeyclub.com in Fourthwall to keep that on our domain too).
 *
 * Env:
 *   FW_STOREFRONT_TOKEN   Fourthwall > Settings > For developers > Storefront API (starts with ptkn_)
 *   MERCH_CHECKOUT_URL    optional, e.g. https://checkout.wkeyclub.com. Defaults to the shop's own domain.
 */
const API = 'https://storefront-api.fourthwall.com/v1';

export interface MerchImage { url: string; width: number; height: number }
export interface MerchVariant {
  id: string;
  price: number;
  currency: string;
  color?: { name: string; swatch: string };
  size?: string;
  inStock: boolean;
  images: MerchImage[];
}
export interface MerchProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  images: MerchImage[];
  variants: MerchVariant[];
  priceFrom: number;
  currency: string;
}

type FwImage = { url: string; transformedUrl?: string; width: number; height: number };
type FwVariant = {
  id: string;
  unitPrice: { value: number; currency: string };
  images?: FwImage[];
  stock?: { type: 'UNLIMITED' | 'LIMITED'; inStock?: number };
  attributes?: { color?: { name: string; swatch: string }; size?: { name: string } };
};
type FwProduct = { id: string; slug: string; name: string; description: string; images?: FwImage[]; variants?: FwVariant[] };

export function merchEnabled() {
  return Boolean(process.env.FW_STOREFRONT_TOKEN);
}

function token() {
  const t = process.env.FW_STOREFRONT_TOKEN;
  if (!t) throw new Error('FW_STOREFRONT_TOKEN is not set');
  return t;
}

async function get<T>(path: string, query: Record<string, string> = {}, revalidate = 300): Promise<T | null> {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  url.searchParams.set('storefront_token', token());
  const res = await fetch(url, { headers: { Accept: 'application/json' }, next: { revalidate, tags: ['merch'] } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Fourthwall ${path} ${res.status}`);
  return (await res.json()) as T;
}

const image = (i: FwImage): MerchImage => ({ url: i.transformedUrl || i.url, width: i.width, height: i.height });

function reshape(p: FwProduct): MerchProduct {
  const variants: MerchVariant[] = (p.variants ?? []).map((v) => ({
    id: v.id,
    price: v.unitPrice.value,
    currency: v.unitPrice.currency,
    color: v.attributes?.color,
    size: v.attributes?.size?.name,
    inStock: v.stock?.type !== 'LIMITED' || (v.stock.inStock ?? 0) > 0,
    images: (v.images ?? []).map(image),
  }));
  const prices = variants.map((v) => v.price);
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description ?? '',
    images: (p.images ?? []).map(image),
    variants,
    priceFrom: prices.length ? Math.min(...prices) : 0,
    currency: variants[0]?.currency ?? 'USD',
  };
}

export async function merchProducts(): Promise<MerchProduct[]> {
  if (!merchEnabled()) return [];
  try {
    const body = await get<{ results: FwProduct[] }>('/collections/all/products', { currency: 'USD' });
    return (body?.results ?? []).map(reshape);
  } catch (e) {
    console.error('[merch] products', e);
    return [];
  }
}

export async function merchProduct(slug: string): Promise<MerchProduct | null> {
  if (!merchEnabled() || !/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  try {
    const body = await get<FwProduct>(`/products/${slug}`, { currency: 'USD' });
    return body ? reshape(body) : null;
  } catch (e) {
    console.error('[merch] product', slug, e);
    return null;
  }
}

async function checkoutBase(): Promise<string> {
  const custom = process.env.MERCH_CHECKOUT_URL?.replace(/\/$/, '');
  if (custom) return custom;
  const shop = await get<{ domain: string; publicDomain?: string }>('/shop', {}, 3600);
  if (!shop) throw new Error('Fourthwall shop not found');
  return shop.publicDomain ? `https://${shop.publicDomain}` : `https://${shop.domain}.fourthwall.com`;
}

/** Create a Fourthwall cart with these variants and return the hosted checkout URL. */
export async function merchCheckoutUrl(items: { variantId: string; quantity: number }[]): Promise<string> {
  const url = new URL(API + '/carts');
  url.searchParams.set('storefront_token', token());
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ items }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Fourthwall cart ${res.status}`);
  const cart = (await res.json()) as { id?: string };
  if (!cart.id) throw new Error('Fourthwall cart has no id');
  const base = await checkoutBase();
  return `${base}/checkout/?cartCurrency=USD&cartId=${encodeURIComponent(cart.id)}`;
}
