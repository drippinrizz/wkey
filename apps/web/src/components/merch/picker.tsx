'use client';
import { useMemo, useState } from 'react';
import type { MerchProduct } from '@/server/merch';
import { bag, checkout, useBag } from '@/lib/merch-bag';
import { cn } from '@/lib/cn';

const money = (n: number, currency = 'USD') => new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);

/** Color, size and quantity for one merch product, then Buy now or Add to bag. */
export function MerchPicker({ product, onColor }: { product: MerchProduct; onColor?: (color: string | undefined) => void }) {
  const colors = useMemo(() => [...new Map(product.variants.filter((v) => v.color).map((v) => [v.color!.name, v.color!])).values()], [product]);
  const sizes = useMemo(() => [...new Set(product.variants.map((v) => v.size).filter(Boolean))] as string[], [product]);
  const [color, setColor] = useState(colors[0]?.name);
  const [size, setSize] = useState<string | undefined>(undefined);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const variant = product.variants.find((v) => (!colors.length || v.color?.name === color) && (!sizes.length || v.size === size));
  const sizeAvailable = (s: string) => product.variants.some((v) => v.size === s && (!colors.length || v.color?.name === color) && v.inStock);
  const ready = !!variant && variant.inStock;
  const line = () => ({
    variantId: variant!.id,
    quantity: qty,
    name: product.name,
    detail: [variant!.color?.name, variant!.size].filter(Boolean).join(', '),
    price: variant!.price,
    image: (variant!.images[0] ?? product.images[0])?.url,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="text-[22px] font-semibold">{money(variant?.price ?? product.priceFrom, product.currency)}</div>

      {colors.length > 1 && (
        <fieldset>
          <legend className="text-[13px] font-semibold text-bone-2">Color · {color}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {colors.map((c) => (
              <button
                key={c.name}
                type="button"
                aria-pressed={c.name === color}
                aria-label={c.name}
                title={c.name}
                onClick={() => {
                  setColor(c.name);
                  onColor?.(c.name);
                }}
                className={cn('size-9 rounded-full ring-offset-2 ring-offset-ink', c.name === color ? 'ring-2 ring-bone' : 'ring-1 ring-line-2 hover:ring-bone-2')}
                style={{ background: c.swatch }}
              />
            ))}
          </div>
        </fieldset>
      )}

      {sizes.length > 0 && (
        <fieldset>
          <legend className="text-[13px] font-semibold text-bone-2">Size</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {sizes.map((s) => (
              <button
                key={s}
                type="button"
                disabled={!sizeAvailable(s)}
                aria-pressed={s === size}
                onClick={() => setSize(s)}
                className={cn(
                  'h-10 min-w-12 rounded-[6px] border px-3 text-[14px] font-semibold',
                  s === size ? 'border-bone bg-bone text-ink' : 'border-line-2 text-bone hover:border-bone-2',
                  'disabled:cursor-not-allowed disabled:opacity-35',
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <label className="flex w-fit flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-bone-2">Quantity</span>
        <select value={qty} onChange={(e) => setQty(Number(e.target.value))} className="h-10 rounded-[6px] border border-line-2 bg-ink-2 px-3 text-[14px]">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!ready || busy}
          onClick={async () => {
            setBusy(true);
            setMsg(null);
            const err = await checkout([line()]);
            if (err) {
              setMsg(err);
              setBusy(false);
            }
          }}
          className="h-12 rounded-full bg-acid px-7 text-[15px] font-semibold text-acid-ink hover:bg-acid-2 disabled:opacity-40"
        >
          {busy ? 'Opening checkout' : sizes.length && !size ? 'Pick a size' : 'Buy now'}
        </button>
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() => {
            bag.add(line());
            setMsg('Added to your bag');
          }}
          className="h-12 rounded-full border border-line-2 px-7 text-[15px] font-semibold hover:border-bone-2 disabled:opacity-40"
        >
          Add to bag
        </button>
      </div>
      {msg && <p role="status" className="text-[14px] text-bone-2">{msg}</p>}
      <p className="text-[13px] text-mute">Made to order and shipped by our print partner. Payment and shipping are handled on the secure checkout page.</p>
    </div>
  );
}

/** Bag summary with checkout. Renders nothing when the bag is empty. */
export function MerchBag() {
  const lines = useBag();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!lines.length) return null;
  const total = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  return (
    <section aria-label="Your bag" className="rounded-[6px] border border-line bg-ink-2 p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[17px] font-semibold">Your bag</h2>
        <span className="text-[14px] text-bone-2">{money(total)} before shipping and tax</span>
      </div>
      <ul className="mt-4 divide-y divide-line">
        {lines.map((l) => (
          <li key={l.variantId} className="flex items-center gap-4 py-3">
            {l.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={l.image} alt="" className="size-14 shrink-0 rounded-[6px] bg-ink-3 object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{l.name}</div>
              <div className="text-[13px] text-bone-2">
                {l.detail}
                {l.quantity > 1 ? ` · ${l.quantity}` : ''}
              </div>
            </div>
            <span className="text-[14px]">{money(l.price * l.quantity)}</span>
            <button type="button" onClick={() => bag.remove(l.variantId)} className="text-[13px] text-bone-2 underline underline-offset-4 hover:text-bone">
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMsg(null);
            const err = await checkout(lines);
            if (err) {
              setMsg(err);
              setBusy(false);
            }
          }}
          className="h-12 rounded-full bg-acid px-7 text-[15px] font-semibold text-acid-ink hover:bg-acid-2 disabled:opacity-40"
        >
          {busy ? 'Opening checkout' : 'Check out'}
        </button>
        {msg && <p role="status" className="text-[14px] text-bone-2">{msg}</p>}
      </div>
    </section>
  );
}
