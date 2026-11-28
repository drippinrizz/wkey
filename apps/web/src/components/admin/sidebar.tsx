'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

export const ADMIN_NAV: { group: string; items: { href: string; label: string; key: string }[] }[] = [
  { group: 'Business', items: [
    { href: '/admin', label: 'Overview', key: '01' },
    { href: '/admin/orders', label: 'Orders', key: '02' },
    { href: '/admin/customers', label: 'Customers', key: '03' },
    { href: '/admin/analytics', label: 'Analytics', key: '04' },
  ] },
  { group: 'Catalog', items: [
    { href: '/admin/products', label: 'Products', key: '05' },
    { href: '/admin/templates', label: 'Templates', key: '06' },
    { href: '/admin/categories', label: 'Categories', key: '07' },
    { href: '/admin/promos', label: 'Promo codes', key: '08' },
  ] },
  { group: 'Ops', items: [{ href: '/admin/exports', label: 'Rendering & AI', key: '09' }] },
];

function isActive(path: string, href: string) {
  return href === '/admin' ? path === '/admin' : path === href || path.startsWith(href + '/');
}

export function AdminSidebar({ email, badges }: { email: string | null; badges: Record<string, number> }) {
  const path = usePathname() ?? '/admin';
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const current = ADMIN_NAV.flatMap((g) => g.items).find((i) => isActive(path, i.href));

  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-6 px-3 py-4">
      {ADMIN_NAV.map((g) => (
        <div key={g.group}>
          <div className="label mb-2 px-2 text-[10px] text-mute-2">{g.group}</div>
          <ul className="flex flex-col">
            {g.items.map((item) => {
              const active = isActive(path, item.href);
              const badge = badges[item.href];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group flex h-8 items-center gap-2.5 rounded-xs px-2 text-[13px] transition-colors',
                      active ? 'bg-ink-4 text-bone' : 'text-bone-2 hover:bg-ink-3 hover:text-bone',
                    )}
                  >
                    <span className={cn('font-mono text-[10px] tabular-nums', active ? 'text-acid' : 'text-mute-2 group-hover:text-mute')}>{item.key}</span>
                    <span className="flex-1">{item.label}</span>
                    {!!badge && <span className="rounded-xs bg-signal px-1 font-mono text-[10px] font-bold leading-4 text-ink">{badge}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* desktop */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line bg-ink lg:flex">
        <Brand />
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <Footer email={email} />
      </aside>
      {/* mobile top bar */}
      <div className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-line bg-ink/95 px-4 backdrop-blur lg:hidden">
        <Link href="/admin" className="flex items-center gap-2">
          <Mark />
          <span className="label text-bone">{current?.label ?? 'Admin'}</span>
        </Link>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="h-8 rounded-xs border border-line-2 px-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
          {open ? 'Close' : 'Menu'}
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-12 z-30 overflow-y-auto border-t border-line bg-ink lg:hidden">
          {nav}
          <Footer email={email} />
        </div>
      )}
    </>
  );
}

function Mark() {
  return <span className="grid size-6 place-items-center rounded-xs bg-acid font-mono text-[12px] font-bold text-ink">W</span>;
}

function Brand() {
  return (
    <Link href="/admin" className="flex h-14 items-center gap-2.5 border-b border-line px-5">
      <Mark />
      <span className="font-mono text-[12px] font-bold uppercase tracking-[0.16em] text-bone">WKeyClub</span>
      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-signal">Admin</span>
    </Link>
  );
}

function Footer({ email }: { email: string | null }) {
  return (
    <div className="border-t border-line px-5 py-3">
      <div className="truncate font-mono text-[11px] text-mute" title={email ?? ''}>
        {email}
      </div>
      <div className="mt-2 flex gap-3 font-mono text-[10px] uppercase tracking-[0.12em]">
        <Link href="/" className="text-mute hover:text-acid">
          Storefront
        </Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className="font-mono text-[10px] uppercase tracking-[0.12em] text-mute hover:text-signal">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
