import Link from 'next/link';
import { Logo } from './logo';
import { getUser } from '@/server/auth';
import { CartButton, MobileMenu, HeaderFrame } from './header-client';

export const NAV = [
  { href: '/shop', label: 'Shop' },
  { href: '/market', label: 'Creator market' },
  { href: '/tools', label: 'Free tools' },
  { href: '/shop/creator-branding', label: 'Brand kits' },
  { href: '/guides', label: 'OBS guides' },
  { href: '/merch', label: 'Merch' },
];

export async function SiteHeader() {
  const user = await getUser().catch(() => null);
  return (
    <HeaderFrame>
      <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-10">
          <Logo />
          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="text-[14px] font-medium text-bone-2 transition-colors hover:text-bone">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link href="/brand" className="hidden text-[14px] font-medium text-bone-2 hover:text-bone lg:block">
                Brand vault
              </Link>
              <Link href="/library" className="hidden px-3 text-[14px] font-medium text-bone-2 hover:text-bone sm:block">
                Library
              </Link>
              {user.role === 'admin' && (
                <Link href="/admin" className="hidden px-2 text-[14px] font-medium text-bone-2 hover:text-bone sm:block">
                  Admin
                </Link>
              )}
              <Link href="/account" aria-label="Account" className="grid size-8 place-items-center rounded-full bg-ink-3 text-[13px] font-semibold uppercase text-bone-2 hover:bg-ink-4">
                {(user.displayName || user.email || '?').slice(0, 1)}
              </Link>
            </>
          ) : (
            <Link href="/login" className="whitespace-nowrap px-3 text-[14px] font-medium text-bone-2 hover:text-bone">
              Sign in
            </Link>
          )}
          <CartButton />
          <MobileMenu nav={NAV} signedIn={!!user} />
        </div>
      </div>
    </HeaderFrame>
  );
}
