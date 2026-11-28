import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { humanize, signedPct } from './format';

/**
 * Admin presentational primitives (server-safe). An internal data tool: dense tables,
 * tabular figures, sentence-case labels in Archivo. Monospace only for ids, codes and JSON.
 */

export function PageHeader({ title, back, actions, children }: { title: ReactNode; back?: { href: string; label: string }; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 pb-1 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-block text-[13px] font-medium text-mute hover:text-bone">
            {back.label}
          </Link>
        )}
        <h1 className="truncate text-[26px] font-bold leading-tight text-bone">{title}</h1>
        {children && <div className="mt-1.5 text-[14px] text-bone-2">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, meta, actions, children, className, bodyClass }: { title?: string; meta?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={cn('min-w-0 rounded-[8px] bg-ink-2', className)}>
      {(title || meta || actions) && (
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pt-3.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
            {title && <h2 className="text-[15px] font-semibold text-bone">{title}</h2>}
            {meta && <span className="text-[13px] text-mute">{meta}</span>}
          </div>
          {actions && <div className="flex items-center gap-3">{actions}</div>}
        </header>
      )}
      <div className={bodyClass ?? 'p-4'}>{children}</div>
    </section>
  );
}

/** Text link used for secondary actions in section headers ("All jobs", "See conversion"). */
export function HeaderLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-[13px] font-medium text-bone-2 hover:text-bone hover:underline hover:underline-offset-4">
      {children}
    </Link>
  );
}

/** Period-over-period change. Neutral colour: a dip is information, not an error. */
export function Delta({ value, className }: { value: number | null; invert?: boolean; className?: string }) {
  return <span className={cn('tabular-nums text-bone-2', className)}>{value === null ? 'New' : signedPct(value).replace('-', '−')}</span>;
}

export function Stat({ label, value, delta, deltaLabel, hint, tone = 'default', href }: {
  label: string; value: ReactNode; delta?: number | null; deltaLabel?: string; hint?: ReactNode; tone?: 'default' | 'warn' | 'danger'; invertDelta?: boolean; href?: string;
}) {
  const body = (
    <>
      <div className="text-[13px] text-mute">{label}</div>
      <div className={cn('mt-1 text-[22px] font-semibold tabular-nums', tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-bone')}>{value}</div>
      {delta === null ? (
        <div className="mt-0.5 text-[12px] text-mute">No earlier data to compare</div>
      ) : (
        (delta !== undefined || deltaLabel) && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-mute">
            {delta !== undefined && <Delta value={delta} />}
            {deltaLabel && <span>{deltaLabel}</span>}
          </div>
        )
      )}
      {hint && <div className="mt-0.5 text-[12px] text-mute">{hint}</div>}
    </>
  );
  const cls = 'block min-w-0 rounded-[6px] px-4 py-3';
  return href ? (
    <Link href={href} className={cn(cls, 'transition-colors hover:bg-ink-3')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Figures on one surface, separated by space. */
export function StatGrid({ children, cols = 4, className }: { children: ReactNode; cols?: 2 | 3 | 4 | 5 | 6; className?: string }) {
  const c = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4', 5: 'sm:grid-cols-3 lg:grid-cols-5', 6: 'sm:grid-cols-3 lg:grid-cols-6' }[cols];
  return <div className={cn('grid grid-cols-2 gap-1 rounded-[8px] bg-ink-2 p-1', c, className)}>{children}</div>;
}

/** Status text colour: only problems get colour; finished/live states are full-contrast, inactive ones fade. */
const STATUS_TONE: Record<string, string> = {
  failed: 'text-danger',
  revoked: 'text-danger',
  stuck: 'text-danger',
  paid: 'text-warn',
  published: 'text-bone',
  fulfilled: 'text-bone',
  succeeded: 'text-bone',
  live: 'text-bone',
  active: 'text-bone',
  admin: 'text-bone',
  running: 'text-bone-2',
  scheduled: 'text-bone-2',
  pending: 'text-bone-2',
  queued: 'text-bone-2',
  draft: 'text-bone-2',
  current: 'text-bone-2',
  refunded: 'text-bone-2',
  customer: 'text-mute',
  history: 'text-mute',
  archived: 'text-mute',
  inactive: 'text-mute',
  expired: 'text-mute',
  canceled: 'text-mute',
  exhausted: 'text-mute',
};

export function Pill({ status, children, className }: { status: string; children?: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-5 shrink-0 items-center rounded-[4px] bg-ink-4 px-1.5 text-[12px] font-medium', STATUS_TONE[status] ?? 'text-bone-2', className)}>
      {children ?? humanize(status)}
    </span>
  );
}

/** Neutral label for enum values (provider, kind, source). Pass the raw value; it is humanized. */
export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-5 items-center rounded-[4px] bg-ink-3 px-1.5 text-[12px] text-bone-2', className)}>
      {typeof children === 'string' ? humanize(children) : children}
    </span>
  );
}

/* ------------------------------------------------------------------ tables */

export function Table({ className, children, ...props }: ComponentProps<'table'>) {
  return (
    <div className="relative -mx-px overflow-x-auto">
      <table className={cn('w-full border-collapse text-left text-[13px] tabular-nums', className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function Th({ className, align, ...props }: ComponentProps<'th'> & { align?: 'right' | 'center' }) {
  return (
    <th
      className={cn(
        'whitespace-nowrap border-b border-line px-3 py-2.5 text-[13px] font-medium text-mute first:pl-4 last:pr-4',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className,
      )}
      {...props}
    />
  );
}

/** `num` = right-aligned-friendly tabular figures (Archivo). `code` = monospace for ids and codes. */
export function Td({ className, align, num, code, ...props }: ComponentProps<'td'> & { align?: 'right' | 'center'; num?: boolean; code?: boolean }) {
  return (
    <td
      className={cn(
        'border-b border-line/70 px-3 py-2 align-middle first:pl-4 last:pr-4',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        num && 'tabular-nums',
        code && 'font-mono text-[12px]',
        className,
      )}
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
      <td colSpan={cols} className="px-4 py-10 text-center text-[14px] text-mute">
        {children}
      </td>
    </tr>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-[6px] bg-ink-3 px-4 py-8 text-center text-[14px] text-mute">{children}</div>;
}

/** Muted placeholder for an empty cell. */
export function None() {
  return <span className="text-mute-2">–</span>;
}

/* ------------------------------------------------------------------ filter bar (plain GET form) */

export function FilterBar({ children, action, reset }: { children: ReactNode; action: string; reset?: boolean }) {
  return (
    <form action={action} method="get" className="flex flex-wrap items-end gap-2">
      {children}
      <button type="submit" className="h-9 rounded-[6px] bg-ink-3 px-3.5 text-[13px] font-semibold text-bone hover:bg-ink-4">
        Apply
      </button>
      {reset && (
        <Link href={action} className="h-9 px-2 text-[13px] font-medium leading-9 text-mute hover:text-bone">
          Clear filters
        </Link>
      )}
    </form>
  );
}

const ctl = 'h-9 rounded-[6px] border border-line bg-ink-2 px-2.5 text-[13px] text-bone outline-none placeholder:text-mute-2 focus:border-bone-2';

export function FilterSelect({ name, label, value, options, allLabel = 'All' }: { name: string; label: string; value?: string; options: { value: string; label: string }[]; allLabel?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[13px] font-medium text-bone-2">{label}</span>
      <select name={name} defaultValue={value ?? ''} className={cn(ctl, 'min-w-32 pr-6')}>
        <option value="">{allLabel}</option>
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
      <span className="text-[13px] font-medium text-bone-2">{label}</span>
      <input name={name} type={type} defaultValue={value ?? ''} placeholder={placeholder} className={cn(ctl, className ?? 'w-56')} />
    </label>
  );
}

export function KV({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[minmax(110px,auto)_1fr] gap-x-4 gap-y-2 text-[13px]', className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-mute">{k}</dt>
          <dd className="min-w-0 break-words text-bone-2">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export const linkCls = 'text-bone underline decoration-line-2 underline-offset-2 hover:decoration-bone';
