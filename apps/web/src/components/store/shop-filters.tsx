import Link from 'next/link';
import { STYLES, STYLE_MAP, type StyleKey } from '@wkey/templates';
import type { Category } from '@/server/types';
import { cn } from '@/lib/cn';
import { Chevron } from './bits';
import { RARITY, type RarityTier } from '@/lib/rarity';
import { KINDS, PRICES, RARITIES, SORTS, shopHref, activeFilterCount, kindLabel, categoryLabel, type ShopFilters } from './filters';

/**
 * Server-rendered shop filters. Every option is a plain link to a shareable URL (no client JS),
 * crawlable, and the back button just works. Filtered views are noindex'd by the page (canonical = unfiltered).
 */

function Opt({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={cn('group flex items-center gap-2.5 py-1.5 text-[14px]', active ? 'font-medium text-bone' : 'text-bone-2 hover:text-bone')}
    >
      {children}
    </Link>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span
      className={cn('grid size-4 shrink-0 place-items-center rounded-[4px] border', on ? 'border-bone bg-bone text-ink' : 'border-line-2 group-hover:border-mute')}
      aria-hidden
    >
      {on && (
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M2 5.2 4.1 7.3 8 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

/** Tiny tier gem for the rarity filter rows, reinforcing the colour language. */
const RARITY_DOT: Record<RarityTier, string> = {
  common: 'var(--color-mute)',
  rare: 'var(--color-cobalt)',
  ultra: 'var(--color-bubble)',
  legendary: 'var(--color-acid)',
};
function RarityDot({ tier }: { tier: RarityTier }) {
  return (
    <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden className="shrink-0">
      <path d="M5 0.4 9.6 5 5 9.6 0.4 5Z" fill={RARITY_DOT[tier]} />
    </svg>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-1.5 text-[14px] font-semibold text-bone">{title}</h2>
      <ul>{children}</ul>
    </div>
  );
}

export function FilterGroups({ base, f }: { base: string; f: ShopFilters }) {
  return (
    <div className="space-y-7">
      <Group title="Style">
        {STYLES.map((s) => {
          const on = f.style === s.key;
          return (
            <li key={s.key}>
              <Opt href={shopHref(base, f, { style: on ? undefined : s.key })} active={on}>
                <Check on={on} />
                {s.name}
              </Opt>
            </li>
          );
        })}
      </Group>
      <Group title="Type">
        {KINDS.map((k) => {
          const on = f.kind === k.value;
          return (
            <li key={k.value}>
              <Opt href={shopHref(base, f, { kind: on ? undefined : k.value })} active={on}>
                <Check on={on} />
                {k.plural}
              </Opt>
            </li>
          );
        })}
      </Group>
      <Group title="Price">
        {PRICES.map((p) => {
          const on = f.price === p.value;
          return (
            <li key={p.value}>
              <Opt href={shopHref(base, f, { price: on ? undefined : p.value })} active={on}>
                <Check on={on} />
                {p.label}
              </Opt>
            </li>
          );
        })}
      </Group>
      <Group title="Rarity">
        {RARITIES.map((r) => {
          const on = f.rarity === r.value;
          return (
            <li key={r.value}>
              <Opt href={shopHref(base, f, { rarity: on ? undefined : r.value })} active={on}>
                <Check on={on} />
                <RarityDot tier={r.value} />
                {r.label}
              </Opt>
            </li>
          );
        })}
      </Group>
    </div>
  );
}

export function CategoryTabs({ categories, f, counts }: { categories: Category[]; f: ShopFilters; counts?: Map<string, number> }) {
  const tabs = [{ slug: undefined as string | undefined, name: 'All products' }, ...categories.map((c) => ({ slug: c.slug, name: categoryLabel(c.slug, c.name) }))];
  return (
    <nav aria-label="Categories" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-6 border-b border-line">
        {tabs.map((t) => {
          const on = f.category === t.slug;
          const n = t.slug ? counts?.get(t.slug) : undefined;
          return (
            <li key={t.slug ?? 'all'}>
              <Link
                href={shopHref('/shop', f, { category: t.slug })}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  '-mb-px flex items-center gap-1.5 border-b-2 py-3 text-[14px] font-medium transition-colors',
                  on ? 'border-bone text-bone' : 'border-transparent text-mute hover:text-bone',
                )}
              >
                {t.name}
                {n ? <span className="text-mute-2">{n}</span> : null}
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
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[14px]">
      <p className="text-bone-2">
        {total} {total === 1 ? 'product' : 'products'}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-mute">Sort by</span>
        {SORTS.map((s) => {
          const on = f.sort === s.value;
          return (
            <Link
              key={s.value}
              href={shopHref(base, f, { sort: s.value })}
              scroll={false}
              aria-current={on ? 'true' : undefined}
              className={cn(on ? 'font-medium text-bone underline decoration-line-2 underline-offset-4' : 'text-bone-2 hover:text-bone')}
            >
              {s.label}
            </Link>
          );
        })}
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
  if (f.rarity) chips.push({ label: RARITY[f.rarity].label, href: shopHref(base, f, { rarity: undefined }) });
  if (!chips.length) return null;
  const clear = shopHref(base, { sort: f.sort, category: ignoreCategory ? f.category : undefined });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          scroll={false}
          aria-label={`Remove filter: ${c.label}`}
          className="inline-flex h-8 items-center gap-2 rounded-[6px] bg-ink-3 px-3 text-[13px] font-medium text-bone hover:bg-ink-4"
        >
          {c.label}
          <span className="text-mute" aria-hidden>
            ×
          </span>
        </Link>
      ))}
      {activeFilterCount(f, { ignoreCategory }) > 1 && (
        <Link href={clear} scroll={false} className="ml-1 text-[13px] font-medium text-mute hover:text-bone">
          Clear all
        </Link>
      )}
    </div>
  );
}

export function SearchForm({ base, f }: { base: string; f: ShopFilters }) {
  return (
    <form action={base} method="get" role="search" className="flex w-full gap-2 sm:w-96">
      {f.style && <input type="hidden" name="style" value={f.style} />}
      {f.kind && <input type="hidden" name="kind" value={f.kind} />}
      {f.price && <input type="hidden" name="price" value={f.price} />}
      {f.rarity && <input type="hidden" name="rarity" value={f.rarity} />}
      {f.sort !== 'featured' && <input type="hidden" name="sort" value={f.sort} />}
      {base === '/shop' && f.category && <input type="hidden" name="category" value={f.category} />}
      <label htmlFor="shop-q" className="sr-only">
        Search products
      </label>
      <input
        id="shop-q"
        name="q"
        type="search"
        defaultValue={f.q ?? ''}
        placeholder="Search overlays, screens and kits"
        maxLength={60}
        className="h-10 min-w-0 flex-1 rounded-[6px] border border-line bg-ink-2 px-3 text-[15px] text-bone outline-none placeholder:text-mute-2 focus:border-bone-2"
      />
      <button type="submit" className="h-10 shrink-0 rounded-[6px] bg-ink-3 px-4 text-[14px] font-semibold text-bone hover:bg-ink-4">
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
      <details className="group rounded-[6px] bg-ink-2 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[14px] font-semibold [&::-webkit-details-marker]:hidden">
          <span>
            Filters{n > 0 && <span className="font-normal text-mute"> ({n} on)</span>}
          </span>
          <Chevron className="text-mute transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-4 pb-5 pt-2">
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
