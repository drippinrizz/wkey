import Link from 'next/link';
import { STYLES, STYLE_MAP, type StyleKey } from '@wkey/templates';
import type { Category } from '@/server/types';
import { cn } from '@/lib/cn';
import { KINDS, PRICES, SORTS, shopHref, activeFilterCount, kindLabel, type ShopFilters } from './filters';

/**
 * Server-rendered shop filters. Every option is a plain link to a shareable URL — no client JS,
 * crawlable, and the back button just works. Filtered views are noindex'd by the page (canonical = unfiltered).
 */

function Opt({ href, active, children, className }: { href: string; active: boolean; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={cn('group flex items-center justify-between gap-3 py-1.5 text-sm transition-colors', active ? 'text-acid' : 'text-bone-2 hover:text-bone', className)}
    >
      {children}
    </Link>
  );
}

function Check({ on }: { on: boolean }) {
  return <span className={cn('grid size-3.5 shrink-0 place-items-center rounded-[2px] border', on ? 'border-acid bg-acid' : 'border-line-2 group-hover:border-bone')} aria-hidden />;
}

export function FilterGroups({ base, f }: { base: string; f: ShopFilters }) {
  return (
    <div className="space-y-8">
      <div>
        <div className="label mb-3">Style</div>
        <ul>
          {STYLES.map((s) => {
            const on = f.style === s.key;
            return (
              <li key={s.key}>
                <Opt href={shopHref(base, f, { style: on ? undefined : s.key })} active={on}>
                  <span className="flex items-center gap-2.5">
                    <Check on={on} />
                    {s.name}
                  </span>
                  <span className="flex" aria-hidden>
                    {s.swatch.map((c, i) => (
                      <span key={i} className="-ml-1 size-2.5 rounded-full ring-1 ring-ink first:ml-0" style={{ background: c }} />
                    ))}
                  </span>
                </Opt>
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <div className="label mb-3">Type</div>
        <ul>
          {KINDS.map((k) => {
            const on = f.kind === k.value;
            return (
              <li key={k.value}>
                <Opt href={shopHref(base, f, { kind: on ? undefined : k.value })} active={on}>
                  <span className="flex items-center gap-2.5">
                    <Check on={on} />
                    {k.plural}
                  </span>
                </Opt>
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <div className="label mb-3">Price</div>
        <ul>
          {PRICES.map((p) => {
            const on = f.price === p.value;
            return (
              <li key={p.value}>
                <Opt href={shopHref(base, f, { price: on ? undefined : p.value })} active={on}>
                  <span className="flex items-center gap-2.5">
                    <Check on={on} />
                    {p.label}
                  </span>
                </Opt>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function CategoryTabs({ categories, f, counts }: { categories: Category[]; f: ShopFilters; counts?: Map<string, number> }) {
  const tabs = [{ slug: undefined as string | undefined, name: 'All' }, ...categories.map((c) => ({ slug: c.slug, name: c.name }))];
  return (
    <nav aria-label="Categories" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex min-w-max border-b border-line">
        {tabs.map((t) => {
          const on = f.category === t.slug;
          const n = t.slug ? counts?.get(t.slug) : undefined;
          return (
            <li key={t.slug ?? 'all'}>
              <Link
                href={shopHref('/shop', f, { category: t.slug })}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  '-mb-px flex items-center gap-2 border-b-2 px-4 py-3.5 font-mono text-[12px] uppercase tracking-[0.12em] transition-colors first:pl-0',
                  on ? 'border-acid text-bone' : 'border-transparent text-mute hover:text-bone',
                )}
              >
                {t.name}
                {n ? <span className={on ? 'text-acid' : 'text-mute-2'}>{n}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SortBar({ base, f, total }: { base: string; f: ShopFilters; total: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="label">
        <span className="text-bone">{total}</span> {total === 1 ? 'product' : 'products'}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="label text-mute-2">Sort</span>
        {SORTS.map((s) => (
          <Link
            key={s.value}
            href={shopHref(base, f, { sort: s.value })}
            scroll={false}
            aria-current={f.sort === s.value ? 'true' : undefined}
            className={cn('font-mono text-[11px] uppercase tracking-[0.12em]', f.sort === s.value ? 'text-acid' : 'text-bone-2 hover:text-bone')}
          >
            {s.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function ActiveChips({ base, f, ignoreCategory }: { base: string; f: ShopFilters; ignoreCategory?: boolean }) {
  const chips: { label: string; href: string }[] = [];
  if (f.q) chips.push({ label: `“${f.q}”`, href: shopHref(base, f, { q: undefined }) });
  if (f.style) chips.push({ label: STYLE_MAP[f.style as StyleKey]?.name ?? f.style, href: shopHref(base, f, { style: undefined }) });
  if (f.kind) chips.push({ label: kindLabel(f.kind), href: shopHref(base, f, { kind: undefined }) });
  if (f.price) chips.push({ label: f.price === 'free' ? 'Free' : 'Paid', href: shopHref(base, f, { price: undefined }) });
  if (!chips.length) return null;
  const clear = shopHref(base, { sort: f.sort, category: ignoreCategory ? f.category : undefined });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          scroll={false}
          className="inline-flex h-7 items-center gap-2 rounded-xs border border-line-2 px-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-bone hover:border-signal hover:text-signal"
        >
          {c.label} <span aria-label="remove">×</span>
        </Link>
      ))}
      {activeFilterCount(f, { ignoreCategory }) > 1 && (
        <Link href={clear} scroll={false} className="label ml-1 hover:text-bone">
          Clear all
        </Link>
      )}
    </div>
  );
}

export function SearchForm({ base, f }: { base: string; f: ShopFilters }) {
  return (
    <form action={base} method="get" role="search" className="flex h-11 w-full items-center rounded-xs border border-line-2 bg-ink-2 focus-within:border-acid sm:w-80">
      {f.style && <input type="hidden" name="style" value={f.style} />}
      {f.kind && <input type="hidden" name="kind" value={f.kind} />}
      {f.price && <input type="hidden" name="price" value={f.price} />}
      {f.sort !== 'featured' && <input type="hidden" name="sort" value={f.sort} />}
      {base === '/shop' && f.category && <input type="hidden" name="category" value={f.category} />}
      <label htmlFor="shop-q" className="sr-only">
        Search products
      </label>
      <input
        id="shop-q"
        name="q"
        defaultValue={f.q ?? ''}
        placeholder="Search overlays, screens, kits…"
        maxLength={60}
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-bone outline-none placeholder:text-mute-2"
      />
      <button type="submit" className="h-full shrink-0 border-l border-line-2 px-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 hover:text-acid">
        Search
      </button>
    </form>
  );
}

/** Desktop sidebar + mobile collapsible, same groups. */
export function FilterPanel({ base, f, ignoreCategory }: { base: string; f: ShopFilters; ignoreCategory?: boolean }) {
  const n = activeFilterCount(f, { ignoreCategory });
  return (
    <>
      <details className="group rounded-xs border border-line lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-mono text-[12px] uppercase tracking-[0.12em] [&::-webkit-details-marker]:hidden">
          <span>Filters {n > 0 && <span className="text-acid">({n})</span>}</span>
          <span className="text-acid transition-transform group-open:rotate-45" aria-hidden>
            +
          </span>
        </summary>
        <div className="border-t border-line px-4 py-6">
          <FilterGroups base={base} f={f} />
        </div>
      </details>
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-24">
          <FilterGroups base={base} f={f} />
        </div>
      </aside>
    </>
  );
}
