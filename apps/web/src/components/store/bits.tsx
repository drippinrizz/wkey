import Link from 'next/link';
import type { ReactNode } from 'react';
import { STYLE_MAP, type StyleKey } from '@wkey/templates';
import { formatPrice } from '@/lib/site';
import { serializeJsonLd, faqJsonLd, type FaqItem, type JsonLd, type BreadcrumbItem } from '@/lib/seo';
import { cn } from '@/lib/cn';

/** <script type="application/ld+json"> with safe serialization. */
export function JsonLdScript({ data }: { data: JsonLd | JsonLd[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}

export function Price({ cents, compareAt, currency = 'usd', className, size = 'md' }: { cents: number; compareAt?: number | null; currency?: string; className?: string; size?: 'md' | 'lg' }) {
  const sale = compareAt && compareAt > cents;
  return (
    <span className={cn('inline-flex items-baseline gap-2 font-semibold tabular-nums', size === 'lg' ? 'text-2xl' : 'text-[15px]', className)}>
      <span className="text-bone">{cents === 0 ? 'Free' : formatPrice(cents, currency)}</span>
      {sale ? (
        <s className={cn('text-mute-2', size === 'lg' ? 'text-base' : 'text-xs')} aria-label={`was ${formatPrice(compareAt, currency)}`}>
          {formatPrice(compareAt, currency)}
        </s>
      ) : null}
    </span>
  );
}

export function SwatchDots({ style, className }: { style?: string | null; className?: string }) {
  const info = style ? STYLE_MAP[style as StyleKey] : undefined;
  if (!info) return null;
  return (
    <span className={cn('inline-flex', className)} aria-hidden>
      {info.swatch.map((c, i) => (
        <span key={i} className="-ml-1 size-2.5 rounded-full ring-1 ring-ink first:ml-0" style={{ background: c }} />
      ))}
    </span>
  );
}

export function Breadcrumbs({ items, inherit }: { items: BreadcrumbItem[]; /** use the surrounding text color (on light backgrounds) */ inherit?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-mute', inherit && '!text-current [&_*]:!text-current [&_a]:opacity-70 [&_a:hover]:opacity-100')}>
      {items.map((it, i) => (
        <span key={it.path} className="flex items-center gap-2">
          {i > 0 && (
            <span className="text-mute-2" aria-hidden>
              /
            </span>
          )}
          {i === items.length - 1 ? (
            <span className="text-bone-2" aria-current="page">
              {it.name}
            </span>
          ) : (
            <Link href={it.path} className="hover:text-bone">
              {it.name}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

/** FAQ list (native <details>, no JS) + FAQPage JSON-LD. */
export function Faq({ items, className, withJsonLd = true }: { items: FaqItem[]; className?: string; withJsonLd?: boolean }) {
  if (!items.length) return null;
  return (
    <div className={cn('border-t border-line', className)}>
      {withJsonLd && <JsonLdScript data={faqJsonLd(items)} />}
      {items.map((it, i) => (
        <details key={i} className="group border-b border-line">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-4 text-left [&::-webkit-details-marker]:hidden">
            <span className="text-[17px] font-semibold leading-snug text-bone">{it.q}</span>
            <Chevron className="mt-1.5 shrink-0 text-mute transition-transform group-open:rotate-180" />
          </summary>
          <p className="max-w-3xl pb-5 text-bone-2">{it.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Disclosure chevron (open/closed state), used on FAQ items and collapsible filters. */
export function Chevron({ className }: { className?: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={className} aria-hidden>
      <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Section with a plain heading (no numbering, no eyebrow). */
export function Section({ label, children, className, id }: { index?: string; label: string; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn('pt-2', className)}>
      <h2 className="display mb-6 text-2xl">{label}</h2>
      {children}
    </section>
  );
}
