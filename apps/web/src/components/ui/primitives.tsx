import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Container({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10', className)} {...props} />;
}

/** Deprecated: eyebrow labels are an AI-design cliché (docs/DESIGN.md). Renders nothing. */
export function Eyebrow(_props: { index?: string; children: ReactNode; className?: string }) {
  return null;
}

export function SectionHeading({ title, intro, action, className }: { index?: string; eyebrow?: string; title: ReactNode; intro?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-4 md:flex-row md:items-end md:justify-between', className)}>
      <div className="max-w-2xl">
        <h2 className="display text-3xl sm:text-4xl">{title}</h2>
        {intro && <p className="mt-3 max-w-xl text-bone-2">{intro}</p>}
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
    outline: 'bg-ink-3 text-bone-2',
  };
  return <span className={cn('inline-flex h-6 items-center rounded-[4px] px-2 text-[12px] font-semibold', tones[tone], className)}>{children}</span>;
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="text-[13px] font-semibold text-bone-2">{label}</span>
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : hint ? <span className="text-xs text-mute">{hint}</span> : null}
    </label>
  );
}

const inputBase =
  'w-full rounded-[6px] border border-line bg-ink-2 px-3 text-[15px] text-bone placeholder:text-mute-2 outline-none transition-colors focus:border-bone-2 disabled:opacity-50';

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
  return <div className={cn('rounded-[8px] bg-ink-2', className)} {...props} />;
}

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[8px] bg-ink-2 px-6 py-10">
      <div className="text-xl font-bold">{title}</div>
      {body && <p className="max-w-md text-bone-2">{body}</p>}
      {action}
    </div>
  );
}

/** Deprecated: marquee tickers removed (docs/DESIGN.md). Renders nothing. */
export function Marquee(_props: { items: string[]; className?: string }) {
  return null;
}
