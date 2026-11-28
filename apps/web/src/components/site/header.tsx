import Link from 'next/link';
import { Logo } from './logo';
import { getUser } from '@/server/auth';
import { CartButton, MobileMenu } from './header-client';

export const NAV = [
  { href: '/shop', label: 'Shop' },
  { href: '/tools', label: 'Tools' },
  { href: '/shop/creator-branding', label: 'Brand Kits' },
  { href: '/guides', label: 'Guides' },
];

export async function SiteHeader() {
  const user = await getUser().catch(() => null);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-10">
          <Logo />
          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="font-mono text-[12px] uppercase tracking-[0.14em] text-bone-2 transition-colors hover:text-acid">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link href="/brand" className="hidden font-mono text-[12px] uppercase tracking-[0.14em] text-bone-2 hover:text-acid lg:block">
                Brand Vault
              </Link>
              <Link href="/library" className="hidden px-3 font-mono text-[12px] uppercase tracking-[0.14em] text-bone-2 hover:text-acid sm:block">
                Library
              </Link>
              {user.role === 'admin' && (
                <Link href="/admin" className="hidden px-2 font-mono text-[12px] uppercase tracking-[0.14em] text-signal hover:text-acid sm:block">
                  Admin
                </Link>
              )}
              <Link href="/account" aria-label="Account" className="grid size-9 place-items-center rounded-full border border-line-2 font-mono text-xs uppercase text-bone-2 hover:border-acid">
                {(user.displayName || user.email || '?').slice(0, 1)}
              </Link>
            </>
          ) : (
            <Link href="/login" className="whitespace-nowrap px-3 font-mono text-[12px] uppercase tracking-[0.14em] text-bone-2 hover:text-acid">
              Sign in
            </Link>
          )}
          <CartButton />
          <MobileMenu nav={NAV} signedIn={!!user} />
        </div>
      </div>
    </header>
  );
}
