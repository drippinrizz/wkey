import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { signedPct } from './format';

/** Admin presentational primitives (server-safe). Dense, hairline, mono labels, tabular numbers. */

export function PageHeader({ eyebrow, title, actions, children }: { eyebrow?: string; title: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="label mb-2">{eyebrow}</div>}
        <h1 className="truncate text-2xl font-bold tracking-tight text-bone">{title}</h1>
        {children && <div className="mt-1.5 text-sm text-mute">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, meta, actions, children, className, bodyClass }: { title: string; meta?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={cn('min-w-0 rounded-sm border border-line bg-ink-2', className)}>
      <header className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
        <div className="flex items-baseline gap-3">
          <h2 className="label text-bone-2">{title}</h2>
          {meta && <span className="font-mono text-[11px] text-mute-2">{meta}</span>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </header>
      <div className={cn('p-4', bodyClass)}>{children}</div>
    </section>
  );
}

export function Delta({ value, invert = false, className }: { value: number | null; invert?: boolean; className?: string }) {
  const good = value === null ? true : invert ? value < 0 : value > 0;
  const flat = value === 0;
  return (
    <span className={cn('font-mono text-[11px] tabular-nums', flat ? 'text-mute' : good ? 'text-acid' : 'text-signal', className)}>
      {value === null ? 'new' : `${value > 0 ? '▲' : value < 0 ? '▼' : '·'} ${signedPct(value).replace(/^[+-]/, '')}`}
    </span>
  );
}

export function Stat({ label, value, delta, deltaLabel, hint, tone = 'default', invertDelta, href }: {
  label: string; value: ReactNode; delta?: number | null; deltaLabel?: string; hint?: ReactNode; tone?: 'default' | 'acid' | 'signal'; invertDelta?: boolean; href?: string;
}) {
  const body = (
    <>
      <div className="label">{label}</div>
      <div className={cn('mt-2.5 font-mono text-2xl font-bold tabular-nums tracking-tight', tone === 'acid' ? 'text-acid' : tone === 'signal' ? 'text-signal' : 'text-bone')}>{value}</div>
      <div className="mt-1.5 flex min-h-4 flex-wrap items-center gap-x-2 text-[11px] text-mute">
        {delta !== undefined && <Delta value={delta} invert={invertDelta} />}
        {deltaLabel && <span className="font-mono">{deltaLabel}</span>}
        {hint && <span className="font-mono">{hint}</span>}
      </div>
    </>
  );
  const cls = 'block min-w-0 bg-ink-2 px-4 py-3.5';
  return href ? (
    <Link href={href} className={cn(cls, 'transition-colors hover:bg-ink-3')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Grid of stats separated by hairlines. */
export function StatGrid({ children, cols = 4, className }: { children: ReactNode; cols?: 2 | 3 | 4 | 5 | 6; className?: string }) {
  const c = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4', 5: 'sm:grid-cols-3 lg:grid-cols-5', 6: 'sm:grid-cols-3 lg:grid-cols-6' }[cols];
  return <div className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line', c, className)}>{children}</div>;
}

const STATUS_TONE: Record<string, string> = {
  published: 'border-acid/40 text-acid',
  fulfilled: 'border-acid/40 text-acid',
  succeeded: 'border-acid/40 text-acid',
  live: 'border-acid/40 text-acid',
  active: 'border-acid/40 text-acid',
  admin: 'border-acid/40 text-acid',
  paid: 'border-warn/50 text-warn',
  running: 'border-cobalt/60 text-[#8fa3ff]',
  scheduled: 'border-cobalt/60 text-[#8fa3ff]',
  pending: 'border-line-2 text-bone-2',
  queued: 'border-line-2 text-bone-2',
  draft: 'border-line-2 text-bone-2',
  current: 'border-line-2 text-bone-2',
  customer: 'border-line-2 text-mute',
  history: 'border-line text-mute',
  archived: 'border-line text-mute-2',
  inactive: 'border-line text-mute-2',
  expired: 'border-line text-mute-2',
  canceled: 'border-line text-mute-2',
  exhausted: 'border-line text-mute-2',
  revoked: 'border-signal/50 text-signal',
  failed: 'border-signal/50 text-signal',
  refunded: 'border-signal/50 text-signal',
};

export function Pill({ status, children, className }: { status: string; children?: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-5 shrink-0 items-center rounded-xs border px-1.5 font-mono text-[10px] uppercase tracking-[0.1em]', STATUS_TONE[status] ?? 'border-line-2 text-bone-2', className)}>
      {children ?? status}
    </span>
  );
}

export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex h-5 items-center rounded-xs bg-ink-4 px-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-bone-2', className)}>{children}</span>;
}

/* ------------------------------------------------------------------ tables */

export function Table({ className, children, ...props }: ComponentProps<'table'>) {
  return (
    <div className="-mx-px overflow-x-auto">
      <table className={cn('w-full border-collapse text-left text-[13px] tabular-nums', className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function Th({ className, align, ...props }: ComponentProps<'th'> & { align?: 'right' | 'center' }) {
  return (
    <th
      className={cn('label whitespace-nowrap border-b border-line px-3 py-2.5 font-normal first:pl-4 last:pr-4', align === 'right' && 'text-right', align === 'center' && 'text-center', className)}
      {...props}
    />
  );
}

export function Td({ className, align, mono, ...props }: ComponentProps<'td'> & { align?: 'right' | 'center'; mono?: boolean }) {
  return (
    <td
      className={cn('border-b border-line/70 px-3 py-2 align-middle first:pl-4 last:pr-4', align === 'right' && 'text-right', align === 'center' && 'text-center', mono && 'font-mono text-[12px]', className)}
      {...props}
    />
  );
}

export function Tr({ className, ...props }: ComponentProps<'tr'>) {
  return <tr className={cn('transition-colors hover:bg-ink-3/60', className)} {...props} />;
}

export function EmptyRow({ cols, children }: { cols: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-10 text-center font-mono text-xs text-mute">
        {children}
      </td>
    </tr>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xs border border-dashed border-line-2 px-4 py-8 text-center font-mono text-xs text-mute">{children}</div>;
}

/* ------------------------------------------------------------------ filter bar (plain GET form) */

export function FilterBar({ children, action, reset }: { children: ReactNode; action: string; reset?: boolean }) {
  return (
    <form action={action} method="get" className="flex flex-wrap items-end gap-2">
      {children}
      <button type="submit" className="h-9 rounded-xs border border-line-2 px-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone hover:border-acid hover:text-acid">
        Apply
      </button>
      {reset && (
        <Link href={action} className="h-9 px-2 font-mono text-[11px] uppercase leading-9 tracking-[0.12em] text-mute hover:text-bone">
          Reset
        </Link>
      )}
    </form>
  );
}

const ctl = 'h-9 rounded-xs border border-line bg-ink-2 px-2.5 text-[13px] text-bone outline-none focus:border-acid';

export function FilterSelect({ name, label, value, options }: { name: string; label: string; value?: string; options: { value: string; label: string }[] }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="label text-[10px]">{label}</span>
      <select name={name} defaultValue={value ?? ''} className={cn(ctl, 'min-w-32 pr-6')}>
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterInput({ name, label, value, placeholder, type = 'text', className }: { name: string; label: string; value?: string; placeholder?: string; type?: string; className?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="label text-[10px]">{label}</span>
      <input name={name} type={type} defaultValue={value ?? ''} placeholder={placeholder} className={cn(ctl, className ?? 'w-56')} />
    </label>
  );
}

export function KV({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[minmax(110px,auto)_1fr] gap-x-4 gap-y-2 text-[13px]', className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="label pt-0.5">{k}</dt>
          <dd className="min-w-0 break-words text-bone-2">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export const linkCls = 'text-bone underline decoration-line-2 underline-offset-2 hover:text-acid hover:decoration-acid';
