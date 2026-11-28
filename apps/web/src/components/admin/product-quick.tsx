'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { cn } from '@/lib/cn';
import { adminFetch, errorText } from './api';

/** Inline featured toggle + sort input on the product list (featured management). */
export function ProductQuickControls({ id, featured, sort }: { id: string; featured: boolean; sort: number }) {
  const router = useRouter();
  const [isFeatured, setFeatured] = useState(featured);
  const [sortVal, setSortVal] = useState(String(sort));
  const [busy, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const save = (patch: { featured?: boolean; sort?: number }) =>
    start(async () => {
      setErr(null);
      try {
        await adminFetch(`/api/admin/products/${id}/quick`, 'PATCH', patch);
        router.refresh();
      } catch (e) {
        setErr(errorText(e));
        setFeatured(featured);
        setSortVal(String(sort));
      }
    });

  return (
    <div className="flex items-center justify-center gap-2" title={err ?? undefined}>
      <button
        type="button"
        aria-pressed={isFeatured}
        aria-label={isFeatured ? 'Unfeature' : 'Feature'}
        disabled={busy}
        onClick={() => {
          setFeatured(!isFeatured);
          save({ featured: !isFeatured });
        }}
        className={cn(
          'h-6 w-14 rounded-xs border font-mono text-[10px] uppercase tracking-[0.1em] transition-colors',
          isFeatured ? 'border-acid bg-acid text-ink' : 'border-line-2 text-mute hover:border-bone hover:text-bone',
        )}
      >
        {isFeatured ? 'Feat.' : 'Off'}
      </button>
      <input
        aria-label="Sort order"
        inputMode="numeric"
        value={sortVal}
        disabled={busy}
        onChange={(e) => setSortVal(e.target.value.replace(/[^\d-]/g, ''))}
        onBlur={() => {
          const n = parseInt(sortVal, 10);
          if (Number.isFinite(n) && n !== sort) save({ sort: n });
          else setSortVal(String(sort));
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className={cn('h-6 w-14 rounded-xs border bg-ink-2 px-1.5 text-right font-mono text-[11px] tabular-nums text-bone outline-none focus:border-acid', err ? 'border-signal' : 'border-line')}
      />
    </div>
  );
}
