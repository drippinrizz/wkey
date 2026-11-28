'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useCart } from '@/lib/cart';

export function CartButton() {
  const lines = useCart();
  return (
    <Link href="/cart" className="relative flex h-9 items-center gap-2 rounded-xs border border-line-2 px-3 font-mono text-[12px] uppercase tracking-[0.14em] hover:border-acid" aria-label={`Cart, ${lines.length} items`}>
      Cart
      <span className={lines.length ? 'text-acid' : 'text-mute'}>{String(lines.length).padStart(2, '0')}</span>
    </Link>
  );
}

export function MobileMenu({ nav, signedIn }: { nav: { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button onClick={() => setOpen((o) => !o)} className="grid size-9 place-items-center rounded-xs border border-line-2" aria-expanded={open} aria-label="Menu">
        <span className="font-mono text-xs">{open ? '✕' : '≡'}</span>
      </button>
      {open && (
        <div className="fixed inset-x-0 top-16 z-50 border-b border-line bg-ink px-4 pb-8 pt-4">
          <nav className="flex flex-col" onClick={() => setOpen(false)}>
            {[...nav, ...(signedIn ? [{ href: '/brand', label: 'Brand Vault' }, { href: '/library', label: 'Library' }, { href: '/account', label: 'Account' }] : [{ href: '/login', label: 'Sign in' }])].map((n) => (
              <Link key={n.href} href={n.href} className="display border-b border-line py-4 text-4xl hover:text-acid">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}
