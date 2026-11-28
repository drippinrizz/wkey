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
      <label className="flex items-center gap-1.5 text-[13px] text-bone-2">
        <input
          type="checkbox"
          checked={isFeatured}
          disabled={busy}
          onChange={() => {
            setFeatured(!isFeatured);
            save({ featured: !isFeatured });
          }}
          className="size-4 accent-[#f3f1ea]"
        />
        <span className="sr-only">Featured</span>
      </label>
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
        className={cn('h-7 w-14 rounded-[6px] border bg-ink-2 px-1.5 text-right text-[13px] tabular-nums text-bone outline-none focus:border-bone-2', err ? 'border-danger' : 'border-line')}
      />
    </div>
  );
}
