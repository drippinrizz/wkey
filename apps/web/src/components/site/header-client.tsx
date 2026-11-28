'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useCart } from '@/lib/cart';

export function CartButton() {
  const lines = useCart();
  return (
    <Link href="/cart" className="relative flex h-9 items-center gap-2 rounded-[6px] bg-ink-3 px-3 text-[14px] font-semibold hover:bg-ink-4" aria-label={`Cart, ${lines.length} items`}>
      Cart
      {lines.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-acid px-1.5 text-[12px] font-bold text-acid-ink">{lines.length}</span>}
    </Link>
  );
}

export function MobileMenu({ nav, signedIn }: { nav: { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button onClick={() => setOpen((o) => !o)} className="grid size-9 place-items-center rounded-[6px] bg-ink-3" aria-expanded={open} aria-label="Menu">
        <span className="text-sm">{open ? '✕' : '☰'}</span>
      </button>
      {open && (
        <div className="fixed inset-x-0 top-16 z-50 border-b border-line bg-ink px-4 pb-8 pt-4">
          <nav className="flex flex-col" onClick={() => setOpen(false)}>
            {[...nav, ...(signedIn ? [{ href: '/brand', label: 'Brand vault' }, { href: '/library', label: 'Library' }, { href: '/account', label: 'Account' }] : [{ href: '/login', label: 'Sign in' }])].map((n) => (
              <Link key={n.href} href={n.href} className="border-b border-line py-4 text-2xl font-bold hover:text-bone-2">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}
