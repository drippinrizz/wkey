import Link from 'next/link';
import { STYLE_MAP, type StyleKey } from '@wkey/templates';
import type { Product } from '@/server/types';
import { Badge } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import { ProductImage } from './product-image';
import { Price, SwatchDots, ArrowRight } from './bits';
import { kindLabel } from './filters';

/** Slim, serializable product shape for cards (server → client safe). */
export interface CardProduct {
  slug: string;
  name: string;
  tagline: string;
  kind: string;
  style: string | null;
  priceCents: number;
  compareAtCents: number | null;
  currency: string;
  image: { url: string; alt: string } | null;
  categoryName: string | null;
}

export function toCardProduct(p: Product): CardProduct {
  const img = p.media.find((m) => m.kind === 'image');
  return {
    slug: p.slug,
    name: p.name,
    tagline: p.tagline,
    kind: p.kind,
    style: p.style,
    priceCents: p.priceCents,
    compareAtCents: p.compareAtCents,
    currency: p.currency,
    image: img ? { url: img.url, alt: img.alt || `${p.name} preview` } : null,
    categoryName: p.categoryName,
  };
}

export function discountPercent(price: number, compareAt: number | null): number {
  if (!compareAt || compareAt <= price || compareAt <= 0) return 0;
  return Math.round((1 - price / compareAt) * 100);
}

export function ProductCard({
  product,
  sizes = '(min-width: 1280px) 25vw, (min-width: 768px) 33vw, (min-width: 520px) 50vw, 100vw',
  index,
  large,
  preload,
}: {
  product: CardProduct;
  sizes?: string;
  index?: number;
  large?: boolean;
  preload?: boolean;
}) {
  const p = product;
  const off = discountPercent(p.priceCents, p.compareAtCents);
  const styleName = p.style ? STYLE_MAP[p.style as StyleKey]?.name : null;
  return (
    <Link href={`/products/${p.slug}`} className="group flex flex-col">
      <div
        className={cn(
          'relative overflow-hidden rounded-xs border border-line bg-ink-2 transition-colors duration-200 group-hover:border-line-2',
          large ? 'aspect-[16/10] lg:aspect-auto lg:flex-1' : 'aspect-[16/10]',
        )}
      >
        <div className="absolute inset-0 transition-transform duration-500 ease-[var(--ease-snap)] group-hover:scale-[1.03]">
          <ProductImage
            src={p.image?.url}
            alt={p.image?.alt ?? `${p.name} preview`}
            name={p.name}
            style={p.style}
            label={kindLabel(p.kind)}
            index={index !== undefined ? String(index + 1).padStart(2, '0') : undefined}
            sizes={large ? '(min-width: 1024px) 50vw, 100vw' : sizes}
            preload={preload}
          />
        </div>
        <div className="absolute left-2.5 top-2.5 flex gap-1.5">
          {p.priceCents === 0 && <Badge tone="acid">Free</Badge>}
          {off > 0 && <Badge tone="signal">−{off}%</Badge>}
          {p.kind === 'bundle' && <Badge tone="default">Bundle</Badge>}
        </div>
        <div className="absolute bottom-2.5 right-2.5 flex translate-y-2 items-center gap-1.5 rounded-xs bg-ink/90 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-bone opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
          View <ArrowRight className="size-3" />
        </div>
      </div>
      <div className="mt-3.5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="label flex items-center gap-2 text-[10px]">
            <SwatchDots style={p.style} />
            <span className="truncate">
              {kindLabel(p.kind)}
              {styleName ? ` · ${styleName}` : ''}
            </span>
          </div>
          <h3 className={cn('mt-2 font-semibold leading-tight text-bone transition-colors group-hover:text-acid', large ? 'text-xl sm:text-2xl' : 'text-[17px]')}>{p.name}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-mute">{p.tagline}</p>
        </div>
        <Price cents={p.priceCents} compareAt={p.compareAtCents} currency={p.currency} className="shrink-0 flex-col items-end gap-0.5" />
      </div>
    </Link>
  );
}

export function ProductGrid({ products, className, startIndex = 0 }: { products: CardProduct[]; className?: string; startIndex?: number }) {
  return (
    <div className={cn('grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4', className)}>
      {products.map((p, i) => (
        <ProductCard key={p.slug} product={p} index={startIndex + i} preload={i < 2} />
      ))}
    </div>
  );
}
