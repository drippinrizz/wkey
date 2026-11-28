'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { KeycapMark } from '@/components/site/logo';

export const ADMIN_NAV: { group: string; items: { href: string; label: string }[] }[] = [
  {
    group: 'Business',
    items: [
      { href: '/admin', label: 'Overview' },
      { href: '/admin/orders', label: 'Orders' },
      { href: '/admin/customers', label: 'Customers' },
      { href: '/admin/analytics', label: 'Analytics' },
    ],
  },
  {
    group: 'Catalog',
    items: [
      { href: '/admin/products', label: 'Products' },
      { href: '/admin/templates', label: 'Templates' },
      { href: '/admin/market', label: 'Creator market' },
      { href: '/admin/categories', label: 'Categories' },
      { href: '/admin/promos', label: 'Promo codes' },
    ],
  },
  { group: 'Operations', items: [{ href: '/admin/exports', label: 'Exports and AI' }] },
];

const BADGE_TITLES: Record<string, string> = {
  '/admin/orders': 'Paid orders that are not fulfilled',
  '/admin/exports': 'Export jobs that failed in the last 24 hours',
  '/admin/market': 'Listings waiting for review, open reports and payout requests',
};

function isActive(path: string, href: string) {
  return href === '/admin' ? path === '/admin' : path === href || path.startsWith(href + '/');
}

export function AdminSidebar({ email, badges, role = 'admin' }: { email: string | null; badges: Record<string, number>; role?: 'admin' | 'moderator' | 'customer' }) {
  const path = usePathname() ?? '/admin';
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  // moderators see only the safety queue
  const groups = role === 'admin' ? ADMIN_NAV : ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.href === '/admin/market') })).filter((g) => g.items.length);
  const current = groups.flatMap((g) => g.items).find((i) => isActive(path, i.href));

  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-6 px-3 py-4">
      {groups.map((g) => (
        <div key={g.group}>
          <div className="mb-1.5 px-2 text-[12px] font-medium text-mute">{g.group}</div>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((item) => {
              const active = isActive(path, item.href);
              const badge = badges[item.href];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex h-8 items-center gap-2 rounded-[6px] px-2 text-[14px] transition-colors',
                      active ? 'bg-ink-3 font-medium text-bone' : 'text-bone-2 hover:bg-ink-2 hover:text-bone',
                    )}
                  >
                    <span className="flex-1">{item.label}</span>
                    {!!badge && (
                      <span className="rounded-[4px] bg-danger/15 px-1.5 text-[12px] font-semibold leading-5 tabular-nums text-danger" title={BADGE_TITLES[item.href]}>
                        {badge}
                      </span>
                    )}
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
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-ink px-4 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2.5">
          <KeycapMark size={24} />
          <span className="text-[15px] font-semibold text-bone">{current?.label ?? 'Admin'}</span>
        </Link>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="h-8 rounded-[6px] bg-ink-3 px-3 text-[13px] font-semibold text-bone hover:bg-ink-4">
          {open ? 'Close' : 'Menu'}
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-14 z-30 overflow-y-auto bg-ink lg:hidden">
          {nav}
          <Footer email={email} />
        </div>
      )}
    </>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex h-14 items-center gap-2.5 border-b border-line px-5">
      <KeycapMark size={24} />
      <span className="text-[16px] font-extrabold tracking-[-0.02em] text-bone">WKeyClub</span>
      <span className="text-[14px] text-mute">Admin</span>
    </Link>
  );
}

function Footer({ email }: { email: string | null }) {
  return (
    <div className="border-t border-line px-5 py-3">
      <div className="truncate text-[13px] text-mute" title={email ?? ''}>
        {email}
      </div>
      <div className="mt-2 flex gap-4 text-[13px] font-medium">
        <Link href="/" className="text-bone-2 hover:text-bone">
          View store
        </Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className="text-bone-2 hover:text-bone">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
