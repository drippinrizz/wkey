import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'bone';
type Size = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 font-mono uppercase tracking-[0.12em] select-none whitespace-nowrap transition-[background,color,border-color,transform] duration-150 active:translate-y-px disabled:opacity-40 disabled:pointer-events-none';

const variants: Record<Variant, string> = {
  primary: 'bg-acid text-acid-ink hover:bg-bone border border-acid hover:border-bone',
  bone: 'bg-bone text-ink hover:bg-acid border border-bone hover:border-acid',
  secondary: 'bg-transparent text-bone border border-line-2 hover:border-bone hover:bg-ink-3',
  ghost: 'bg-transparent text-bone-2 hover:text-bone hover:bg-ink-3 border border-transparent',
  danger: 'bg-transparent text-danger border border-danger/50 hover:bg-danger hover:text-ink',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[11px] rounded-xs',
  md: 'h-10 px-4 text-[12px] rounded-xs',
  lg: 'h-13 px-6 text-[13px] rounded-xs',
};

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({ variant = 'primary', size = 'md', className, ...props }: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  href,
  children,
  ...props
}: Omit<ComponentProps<typeof Link>, 'href'> & { href: string; variant?: Variant; size?: Size; children: ReactNode }) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}
