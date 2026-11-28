import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'bone';
type Size = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 font-sans font-semibold select-none whitespace-nowrap rounded-[6px] transition-colors duration-150 disabled:opacity-40 disabled:pointer-events-none';

/** primary = the one main action on a page (acid). Everything else is quiet. */
const variants: Record<Variant, string> = {
  primary: 'bg-acid text-acid-ink hover:bg-acid-2',
  bone: 'bg-bone text-ink hover:bg-bone-2',
  secondary: 'bg-ink-3 text-bone hover:bg-ink-4',
  ghost: 'bg-transparent text-bone-2 hover:text-bone hover:bg-ink-3',
  danger: 'bg-transparent text-danger hover:bg-danger/10',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-[14px]',
  lg: 'h-12 px-5 text-[15px]',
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
