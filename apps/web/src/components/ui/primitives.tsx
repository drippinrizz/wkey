import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Container({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10', className)} {...props} />;
}

/** "[ 01 ]  STREAM ESSENTIALS" — mono index + label */
export function Eyebrow({ index, children, className }: { index?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('label flex items-center gap-3', className)}>
      {index && <span className="text-acid">[ {index} ]</span>}
      <span>{children}</span>
    </div>
  );
}

export function SectionHeading({ index, eyebrow, title, intro, action, className }: { index?: string; eyebrow: string; title: ReactNode; intro?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-5 md:flex-row md:items-end md:justify-between', className)}>
      <div className="max-w-3xl">
        <Eyebrow index={index}>{eyebrow}</Eyebrow>
        <h2 className="display mt-4 text-5xl sm:text-6xl lg:text-7xl">{title}</h2>
        {intro && <p className="mt-4 max-w-xl text-bone-2">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

export function Badge({ tone = 'default', className, children }: { tone?: 'default' | 'acid' | 'signal' | 'cobalt' | 'outline'; className?: string; children: ReactNode }) {
  const tones = {
    default: 'bg-ink-4 text-bone-2',
    acid: 'bg-acid text-acid-ink',
    signal: 'bg-signal text-ink',
    cobalt: 'bg-cobalt text-bone',
    outline: 'border border-line-2 text-bone-2',
  };
  return <span className={cn('inline-flex h-5 items-center rounded-xs px-1.5 font-mono text-[10px] uppercase tracking-[0.12em]', tones[tone], className)}>{children}</span>;
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="label">{label}</span>
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : hint ? <span className="text-xs text-mute">{hint}</span> : null}
    </label>
  );
}

const inputBase =
  'w-full rounded-xs border border-line bg-ink-2 px-3 text-sm text-bone placeholder:text-mute-2 outline-none transition-colors focus:border-acid disabled:opacity-50';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(inputBase, 'h-10', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(inputBase, 'min-h-24 py-2', className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select className={cn(inputBase, 'h-10 appearance-none bg-[length:10px] bg-[right_12px_center] bg-no-repeat pr-8', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%238c8c86'/%3E%3C/svg%3E\")" }} {...props}>
      {children}
    </select>
  );
}

export function Panel({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('rounded-sm border border-line bg-ink-2', className)} {...props} />;
}

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid-bg flex flex-col items-center justify-center gap-4 rounded-sm border border-dashed border-line-2 px-6 py-16 text-center">
      <div className="display text-3xl">{title}</div>
      {body && <p className="max-w-md text-sm text-mute">{body}</p>}
      {action}
    </div>
  );
}

/** Infinite horizontal ticker (pure CSS). Duplicate content for seamless loop. */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const row = (
    <div className="flex shrink-0 items-center">
      {items.map((it, i) => (
        <span key={i} className="flex items-center">
          <span className="px-6">{it}</span>
          <span className="text-acid">✦</span>
        </span>
      ))}
    </div>
  );
  return (
    <div className={cn('overflow-hidden whitespace-nowrap', className)} aria-hidden>
      <div className="flex w-max animate-marquee">
        {row}
        {row}
      </div>
    </div>
  );
}
