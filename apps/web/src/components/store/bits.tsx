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
    <span className={cn('inline-flex items-baseline gap-2 font-mono tabular-nums', size === 'lg' ? 'text-2xl' : 'text-sm', className)}>
      <span className={cents === 0 ? 'text-acid' : 'text-bone'}>{cents === 0 ? 'Free' : formatPrice(cents, currency)}</span>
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
    <nav aria-label="Breadcrumb" className={cn('label flex flex-wrap items-center gap-2', inherit && '!text-current [&_*]:!text-current [&_a]:opacity-70 [&_a:hover]:opacity-100')}>
      {items.map((it, i) => (
        <span key={it.path} className="flex items-center gap-2">
          {i > 0 && <span className="text-mute-2">/</span>}
          {i === items.length - 1 ? (
            <span className="text-bone-2" aria-current="page">
              {it.name}
            </span>
          ) : (
            <Link href={it.path} className="hover:text-acid">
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
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-left [&::-webkit-details-marker]:hidden">
            <span className="flex gap-4">
              <span className="label mt-1.5 shrink-0 text-mute-2">{String(i + 1).padStart(2, '0')}</span>
              <span className="text-lg font-semibold leading-snug text-bone group-hover:text-acid">{it.q}</span>
            </span>
            <span className="mt-1 font-mono text-lg leading-none text-acid transition-transform group-open:rotate-45" aria-hidden>
              +
            </span>
          </summary>
          <p className="max-w-3xl pb-6 pl-10 text-bone-2">{it.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Numbered editorial section wrapper: "[ 03 ] LABEL" on a hairline. */
export function Section({ index, label, children, className, id }: { index?: string; label: string; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn('border-t border-line pt-6', className)}>
      <div className="label mb-8 flex items-center gap-3">
        {index && <span className="text-acid">[ {index} ]</span>}
        <span>{label}</span>
      </div>
      {children}
    </section>
  );
}

export function ArrowRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn('size-4', className)} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2 8h11M9 3.5 13.5 8 9 12.5" />
    </svg>
  );
}

export function ArrowUpRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn('size-4', className)} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M4 12 12 4M5.5 4H12v6.5" />
    </svg>
  );
}
