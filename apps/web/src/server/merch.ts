import 'server-only';

/**
 * Club merch catalog, read from a WooCommerce store that Tapstitch fulfils from.
 * Customers never see that store: products are listed on wkeyclub.com, paid for with the site's Stripe
 * account (src/server/merch-orders.ts), and each paid order is created in WooCommerce, where the
 * Tapstitch plugin picks it up.
 *
 * Env:
 *   WOO_URL               e.g. https://shop.wkeyclub.com
 *   WOO_CONSUMER_KEY      WooCommerce > Settings > Advanced > REST API (read/write)
 *   WOO_CONSUMER_SECRET
 */

export interface MerchImage { url: string; width: number; height: number }
export interface MerchVariant {
  /** "productId:variationId" (variationId 0 for simple products) */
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

type WooImage = { src: string; alt?: string };
type WooAttr = { name: string; option: string };
type WooVariation = { id: number; price: string; stock_status: string; image?: WooImage | null; attributes: WooAttr[]; status?: string };
type WooProduct = {
  id: number; slug: string; name: string; type: string; status: string; price: string; stock_status: string;
  description: string; short_description: string; images: WooImage[]; variations: number[];
};

export function wooConfigured() {
  return Boolean(process.env.WOO_URL && process.env.WOO_CONSUMER_KEY && process.env.WOO_CONSUMER_SECRET);
}

function wooBase() {
  return process.env.WOO_URL!.replace(/\/$/, '') + '/wp-json/wc/v3';
}
function wooAuth() {
  return 'Basic ' + Buffer.from(`${process.env.WOO_CONSUMER_KEY}:${process.env.WOO_CONSUMER_SECRET}`).toString('base64');
}

export async function woo<T>(path: string, init: RequestInit & { revalidate?: number } = {}): Promise<T> {
  const { revalidate, ...rest } = init;
  const res = await fetch(wooBase() + path, {
    ...rest,
    headers: { Authorization: wooAuth(), Accept: 'application/json', 'Content-Type': 'application/json', ...rest.headers },
    ...(revalidate !== undefined ? { next: { revalidate, tags: ['merch'] } } : { cache: 'no-store' }),
  });
  if (!res.ok) throw new Error(`WooCommerce ${rest.method ?? 'GET'} ${path} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

const img = (i: WooImage): MerchImage => ({ url: i.src, width: 0, height: 0 });
const SWATCH: Record<string, string> = { black: '#111110', 'washed black': '#2a2928', 'faded black': '#2a2928', charcoal: '#36363a', asphalt: '#3b3b3d', cream: '#efe7d6', bone: '#efe7d6', white: '#f6f6f4', grey: '#9a9a9a', gray: '#9a9a9a', navy: '#1f2a44' };
const swatch = (name: string) => SWATCH[name.toLowerCase()] ?? '#777777';
const attr = (attrs: WooAttr[], ...names: string[]) => attrs.find((a) => names.includes(a.name.toLowerCase()))?.option;
const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

async function reshape(p: WooProduct, revalidate = 300): Promise<MerchProduct> {
  let variants: MerchVariant[];
  if (p.type === 'variable') {
    const vars = await woo<WooVariation[]>(`/products/${p.id}/variations?per_page=100`, { revalidate });
    variants = vars
      .filter((v) => (v.status ?? 'publish') === 'publish' && v.price !== '')
      .map((v) => {
        const color = attr(v.attributes, 'color', 'colour', 'pa_color');
        return {
          id: `${p.id}:${v.id}`,
          price: Number(v.price),
          currency: 'USD',
          color: color ? { name: color, swatch: swatch(color) } : undefined,
          size: attr(v.attributes, 'size', 'pa_size'),
          inStock: v.stock_status === 'instock',
          images: v.image?.src ? [img(v.image)] : [],
        };
      });
  } else {
    variants = [{ id: `${p.id}:0`, price: Number(p.price), currency: 'USD', inStock: p.stock_status === 'instock', images: [] }];
  }
  const prices = variants.map((v) => v.price).filter((n) => Number.isFinite(n));
  return {
    id: String(p.id),
    slug: p.slug,
    name: p.name,
    description: plain(p.short_description || p.description),
    images: p.images.map(img),
    variants,
    priceFrom: prices.length ? Math.min(...prices) : 0,
    currency: 'USD',
  };
}

export function merchEnabled() {
  return wooConfigured() && Boolean(process.env.STRIPE_SECRET_KEY);
}

export async function merchProducts(): Promise<MerchProduct[]> {
  if (!merchEnabled()) return [];
  try {
    const list = await woo<WooProduct[]>('/products?status=publish&per_page=50&orderby=menu_order&order=asc', { revalidate: 300 });
    return await Promise.all(list.map((p) => reshape(p)));
  } catch (e) {
    console.error('[merch] products', e);
    return [];
  }
}

export async function merchProduct(slug: string): Promise<MerchProduct | null> {
  if (!merchEnabled() || !/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  try {
    const [p] = await woo<WooProduct[]>(`/products?slug=${encodeURIComponent(slug)}&status=publish`, { revalidate: 300 });
    return p ? await reshape(p) : null;
  } catch (e) {
    console.error('[merch] product', slug, e);
    return null;
  }
}

/** Live (uncached) price and stock for one variant, for checkout. Never trusts the client. */
export async function merchLine(variantId: string): Promise<{ productId: number; variationId: number; name: string; unitCents: number; image: string | null } | null> {
  const m = /^(\d{1,12}):(\d{1,12})$/.exec(variantId);
  if (!m) return null;
  const productId = Number(m[1]), variationId = Number(m[2]);
  const p = await woo<WooProduct>(`/products/${productId}`);
  if (p.status !== 'publish') return null;
  if (variationId) {
    const v = await woo<WooVariation>(`/products/${productId}/variations/${variationId}`);
    if (v.stock_status !== 'instock' || v.price === '') return null;
    const detail = [attr(v.attributes, 'color', 'colour', 'pa_color'), attr(v.attributes, 'size', 'pa_size')].filter(Boolean).join(', ');
    return { productId, variationId, name: detail ? `${p.name}, ${detail}` : p.name, unitCents: Math.round(Number(v.price) * 100), image: v.image?.src ?? p.images[0]?.src ?? null };
  }
  if (p.stock_status !== 'instock' || p.price === '') return null;
  return { productId, variationId: 0, name: p.name, unitCents: Math.round(Number(p.price) * 100), image: p.images[0]?.src ?? null };
}
