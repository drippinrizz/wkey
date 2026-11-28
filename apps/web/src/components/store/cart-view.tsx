'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { cart, useCart } from '@/lib/cart';
import { formatPrice } from '@/lib/site';
import { buttonClass } from '@/components/ui/button';
import { Badge } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import { ProductImage } from './product-image';
import { ProductCard, type CardProduct } from './product-card';
import { kindLabel } from './filters';

/** POST /api/checkout/quote response (docs/CONTRACTS.md + includedIn/unavailable extensions). */
export interface QuoteLine {
  productId: string;
  slug: string;
  name: string;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
  owned: boolean;
  includedIn?: string | null;
}
export interface Quote {
  lines: QuoteLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  currency: string;
  promo: { code: string; applied: boolean; message: string } | null;
  unavailable?: string[];
}

type ApiError = { status: number; code: string; message: string };

async function postJson<T>(url: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: ApiError }> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: { status: res.status, code: json?.error?.code ?? 'error', message: json?.error?.message ?? 'Something went wrong. Please try again.' } };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: { status: 0, code: 'network', message: 'You appear to be offline. Check your connection and try again.' } };
  }
}

/** Marketing attribution captured from the landing URL (utm_*), passed through to checkout. */
function readAttribution(): Record<string, string> | undefined {
  try {
    const raw = sessionStorage.getItem('wk_attr');
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

export function CartView({ catalog, suggestions, canceled }: { catalog: Record<string, CardProduct>; suggestions: CardProduct[]; canceled: boolean }) {
  const router = useRouter();
  const lines = useCart();
  const slugs = useMemo(() => lines.map((l) => l.slug), [lines]);
  const [hydrated, setHydrated] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [loading, setLoading] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const reqId = useRef(0);

  useEffect(() => setHydrated(true), []);

  const refresh = useCallback(async (items: string[], promoCode: string | null) => {
    if (!items.length) {
      setQuote(null);
      return;
    }
    const id = ++reqId.current;
    setLoading(true);
    const r = await postJson<Quote>('/api/checkout/quote', { items, ...(promoCode ? { promoCode } : {}) });
    if (id !== reqId.current) return;
    setLoading(false);
    if (r.ok) {
      setQuote(r.data);
      setQuoteError('');
    } else setQuoteError(r.error.message);
  }, []);

  useEffect(() => {
    if (hydrated) void refresh(slugs, promo);
  }, [hydrated, slugs, promo, refresh]);

  async function checkout() {
    setCheckingOut(true);
    setCheckoutError('');
    const r = await postJson<{ kind: 'redirect'; url: string } | { kind: 'fulfilled'; orderId: string }>('/api/checkout', {
      items: slugs,
      ...(promo ? { promoCode: promo } : {}),
      ...(readAttribution() ? { attribution: readAttribution() } : {}),
    });
    if (r.ok) {
      if (r.data.kind === 'redirect') {
        window.location.assign(r.data.url);
        return;
      }
      cart.clear();
      router.push(`/checkout/success?order=${encodeURIComponent(r.data.orderId)}`);
      return;
    }
    setCheckingOut(false);
    const e = r.error;
    if (e.status === 401) {
      router.push('/login?next=/cart');
      return;
    }
    if (e.code === 'promo_invalid') setPromo(null);
    setCheckoutError(e.message);
    void refresh(slugs, e.code === 'promo_invalid' ? null : promo);
  }

  if (!hydrated) return <CartSkeleton />;

  if (!slugs.length) {
    return (
      <div>
        {canceled && <CanceledBanner />}
        <div className="rounded-[8px] bg-ink-2 px-6 py-10">
          <h2 className="text-xl font-bold">Your cart is empty</h2>
          <p className="mt-2 max-w-md text-bone-2">Add something from the shop, or start with a free template. You can try any template in the editor before you buy it.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/shop" className={buttonClass('primary', 'lg')}>
              Browse the shop
            </Link>
            <Link href="/shop?price=free" className={buttonClass('secondary', 'lg')}>
              See free templates
            </Link>
          </div>
        </div>
        {suggestions.length > 0 && (
          <section className="mt-16" aria-labelledby="sugg-title">
            <h2 id="sugg-title" className="display text-3xl">
              Free and featured
            </h2>
            <div className="mt-6 grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
              {suggestions.slice(0, 4).map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const currency = quote?.currency ?? 'usd';
  const bySlug = new Map((quote?.lines ?? []).map((l) => [l.slug, l]));
  const unavailable = new Set(quote?.unavailable ?? []);
  const payable = (quote?.lines ?? []).filter((l) => !l.owned && !l.includedIn);
  const nameOf = (slug: string) => catalog[slug]?.name ?? bySlug.get(slug)?.name ?? slug;
  const blocked = unavailable.size > 0 || !payable.length;

  return (
    <div>
      {canceled && <CanceledBanner />}
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-8">
          <div className="flex items-center justify-between border-b border-line pb-3 text-[14px]">
            <span className="text-bone-2">
              {slugs.length} {slugs.length === 1 ? 'item' : 'items'}
            </span>
            {loading && <span className="text-mute">Updating prices…</span>}
          </div>
          {unavailable.size > 0 && (
            <div role="alert" className="mt-4 flex flex-col gap-3 rounded-[6px] bg-warn/10 px-4 py-3 text-[14px] text-bone sm:flex-row sm:items-center sm:justify-between">
              <span>{unavailable.size === 1 ? 'One item is' : `${unavailable.size} items are`} no longer for sale. Remove {unavailable.size === 1 ? 'it' : 'them'} to check out.</span>
              <button type="button" onClick={() => unavailable.forEach((s) => cart.remove(s))} className="shrink-0 text-[14px] font-semibold text-bone underline underline-offset-4">
                Remove unavailable items
              </button>
            </div>
          )}
          <ul className="divide-y divide-line border-b border-line">
            {slugs.map((slug) => {
              const info = catalog[slug];
              const line = bySlug.get(slug);
              const gone = unavailable.has(slug);
              return (
                <li key={slug} className={cn('grid grid-cols-[96px_1fr] gap-4 py-5 sm:grid-cols-[160px_1fr_auto] sm:gap-6', gone && 'opacity-60')}>
                  <Link href={`/products/${slug}`} className="relative block aspect-[16/10] overflow-hidden rounded-[6px] bg-ink-2" tabIndex={-1} aria-hidden>
                    <ProductImage src={info?.image?.url} alt="" name={nameOf(slug)} sizes="160px" />
                  </Link>
                  <div className="min-w-0">
                    <Link href={`/products/${slug}`} className="block text-[17px] font-semibold leading-tight hover:underline hover:underline-offset-4">
                      {nameOf(slug)}
                    </Link>
                    <div className="mt-1 truncate text-[13px] text-mute">{info ? kindLabel(info.kind) : 'Product'}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {gone && <Badge>No longer for sale</Badge>}
                      {line?.owned && <Badge>You already own this, so it’s free</Badge>}
                      {line?.includedIn && <Badge>Included in {nameOf(line.includedIn)}</Badge>}
                    </div>
                    <div className="mt-3 sm:hidden">
                      <LinePrice line={line} currency={currency} gone={gone} inline />
                    </div>
                    <button type="button" onClick={() => cart.remove(slug)} className="mt-3 text-[13px] font-medium text-mute hover:text-bone">
                      Remove
                    </button>
                  </div>
                  <div className="hidden text-right sm:block">
                    <LinePrice line={line} currency={currency} gone={gone} />
                  </div>
                </li>
              );
            })}
          </ul>
          <Link href="/shop" className="mt-6 inline-block text-[14px] font-medium text-bone-2 hover:text-bone">
            Continue shopping
          </Link>
        </div>

        <aside className="lg:col-span-4" aria-label="Order summary">
          <div className="rounded-[8px] bg-ink-2 p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="text-[17px] font-semibold">Order summary</h2>
            <form
              className="mt-5"
              onSubmit={(e) => {
                e.preventDefault();
                const code = promoInput.trim();
                setPromo(code || null);
                if (code === promo) void refresh(slugs, code || null);
              }}
            >
              <label htmlFor="promo" className="text-[13px] font-semibold text-bone-2">
                Promo code
              </label>
              <div className="mt-1.5 flex h-10 gap-2">
                <input
                  id="promo"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase().slice(0, 40))}
                  placeholder="Enter code"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-full min-w-0 flex-1 rounded-[6px] border border-line bg-ink px-3 text-[15px] text-bone outline-none placeholder:text-mute-2 focus:border-bone-2"
                />
                <button type="submit" className={buttonClass('secondary', 'md', 'h-full')}>
                  Apply
                </button>
              </div>
              {quote?.promo && (
                <p className={cn('mt-2 text-[14px]', quote.promo.applied ? 'text-bone-2' : 'text-danger')} role="status">
                  {quote.promo.message}
                  {quote.promo.applied && (
                    <button
                      type="button"
                      className="ml-2 text-[13px] font-medium text-mute hover:text-bone"
                      onClick={() => {
                        setPromo(null);
                        setPromoInput('');
                      }}
                    >
                      Remove
                    </button>
                  )}
                </p>
              )}
            </form>

            <dl className="mt-6 space-y-2 border-t border-line pt-5 text-[15px] tabular-nums">
              <div className="flex justify-between">
                <dt className="text-mute">Subtotal</dt>
                <dd className="text-bone-2">{quote ? formatMoney(quote.subtotalCents, currency) : '…'}</dd>
              </div>
              {quote && quote.discountCents > 0 && (
                <div className="flex justify-between">
                  <dt className="text-mute">Discount</dt>
                  <dd className="text-bone-2">−{formatMoney(quote.discountCents, currency)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <dt className="font-semibold text-bone">Total</dt>
                <dd className="text-2xl font-bold">{quote ? formatMoney(quote.totalCents, currency) : '…'}</dd>
              </div>
            </dl>

            <button type="button" onClick={checkout} disabled={checkingOut || !quote || loading || blocked} className={buttonClass('primary', 'lg', 'mt-6 w-full')}>
              {checkingOut ? 'Starting checkout…' : quote && quote.totalCents === 0 && payable.length ? 'Get it free' : 'Check out'}
            </button>
            {!payable.length && quote && unavailable.size === 0 && (
              <p className="mt-3 text-[14px] text-mute">
                You already own everything here. Find it in your{' '}
                <Link href="/library" className="text-bone underline underline-offset-4">
                  library
                </Link>
                .
              </p>
            )}
            {(checkoutError || quoteError) && (
              <p role="alert" className="mt-3 text-[14px] text-danger">
                {checkoutError || quoteError}
              </p>
            )}
            <ul className="mt-6 space-y-2 border-t border-line pt-5 text-[13px] text-mute">
              <li>Prices are checked again when you check out.</li>
              <li>Stripe handles the card payment. We never see your card number.</li>
              <li>Everything you buy shows up in your library as soon as you’ve paid.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Like formatPrice, but 0 renders as "$0" (a total, not a product price). */
function formatMoney(cents: number, currency: string) {
  if (cents !== 0) return formatPrice(cents, currency);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: 0 }).format(0);
}

function LinePrice({ line, currency, gone, inline }: { line?: QuoteLine; currency: string; gone: boolean; inline?: boolean }) {
  if (gone) return <span className="text-[14px] text-mute">Unavailable</span>;
  if (!line) return <span className="inline-block h-4 w-12 rounded-[4px] bg-ink-3" aria-label="Loading price" />;
  const struck = line.owned || !!line.includedIn;
  return (
    <span className={cn('flex text-[15px] tabular-nums', inline ? 'flex-row-reverse justify-end gap-2' : 'flex-col items-end gap-0.5')}>
      {struck ? (
        <>
          <s className="text-mute-2">{formatPrice(line.unitPriceCents, currency)}</s>
          <span className="text-bone">{formatMoney(0, currency)}</span>
        </>
      ) : line.discountCents > 0 ? (
        <>
          <s className="text-mute-2">{formatPrice(line.unitPriceCents, currency)}</s>
          <span className="text-bone">{formatMoney(line.totalCents, currency)}</span>
        </>
      ) : (
        <span className="text-bone">{formatPrice(line.totalCents, currency)}</span>
      )}
    </span>
  );
}

function CanceledBanner() {
  return (
    <div role="status" className="mb-8 rounded-[6px] bg-ink-2 px-4 py-3 text-[14px]">
      <strong className="font-semibold text-bone">Checkout was canceled and you weren’t charged.</strong> <span className="text-bone-2">Your cart is still here.</span>
    </div>
  );
}

function CartSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-12" aria-busy="true" aria-label="Loading cart">
      <div className="space-y-4 lg:col-span-8">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 rounded-[6px] bg-ink-2" />
        ))}
      </div>
      <div className="h-80 rounded-[8px] bg-ink-2 lg:col-span-4" />
    </div>
  );
}
