import Link from 'next/link';
import type { ReactNode } from 'react';
import { KeycapMark } from '@/components/site/logo';
import { cn } from '@/lib/cn';

const LINKS = [
  { href: '/studio/widgets', label: 'Widgets', key: 'widgets' },
  { href: '/studio/media-kit', label: 'Media kit', key: 'media-kit' },
  { href: '/projects', label: 'Projects', key: 'projects' },
  { href: '/brand', label: 'Brand vault', key: 'brand' },
] as const;

/** Slim full-screen tool chrome for the streaming + business tools (studio pages don't use the site layout). */
export function StudioBar({ active, crumbs = [], right }: { active?: (typeof LINKS)[number]['key']; crumbs?: { href?: string; label: string }[]; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ink">
      <div className="flex h-14 items-center gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="WKeyClub home" className="shrink-0">
          <KeycapMark size={24} />
        </Link>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[14px] text-mute">
          {crumbs.map((c, i) => (
            <span key={i} className="flex min-w-0 items-center gap-2">
              {i > 0 && <span className="text-mute-2" aria-hidden>/</span>}
              {c.href ? (
                <Link href={c.href} className="shrink-0 font-medium hover:text-bone">
                  {c.label}
                </Link>
              ) : (
                <span className="truncate font-medium text-bone">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <nav aria-label="Studio" className="hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <Link
                key={l.key}
                href={l.href}
                aria-current={active === l.key ? 'page' : undefined}
                className={cn(
                  'rounded-[6px] px-3 py-1.5 text-[14px] font-medium transition-colors',
                  active === l.key ? 'bg-ink-3 text-bone' : 'text-bone-2 hover:text-bone',
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          {right}
        </div>
      </div>
    </header>
  );
}
