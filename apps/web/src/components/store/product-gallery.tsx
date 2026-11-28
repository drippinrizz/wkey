'use client';
import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import { ProductImage } from './product-image';

export interface GalleryItem {
  url: string;
  alt: string;
}

/** Product gallery: main image + thumbnails; click the main image for a keyboard-friendly full-screen view. */
export function ProductGallery({ items, name, style, label }: { items: GalleryItem[]; name: string; style: string | null; label: string }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const list = items.length ? items : [{ url: '', alt: `${name} preview` }];
  const cur = list[Math.min(active, list.length - 1)];
  const step = useCallback((d: number) => setActive((i) => (i + d + list.length) % list.length), [list.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, step]);

  return (
    <div>
      <button
        type="button"
        onClick={() => cur.url && setOpen(true)}
        className={cn('relative block aspect-[16/10] w-full overflow-hidden rounded-[6px] bg-ink-2', cur.url ? 'cursor-zoom-in' : 'cursor-default')}
        aria-label={cur.url ? `View larger: ${cur.alt}` : cur.alt}
      >
        <ProductImage key={cur.url || 'none'} src={cur.url || null} alt={cur.alt} name={name} style={style} label={label} sizes="(min-width: 1024px) 58vw, 100vw" preload={active === 0} />
      </button>
      {list.length > 1 && (
        <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
          {list.map((it, i) => (
            <button
              key={it.url + i}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}: ${it.alt}`}
              aria-current={i === active ? 'true' : undefined}
              className={cn(
                'relative aspect-[16/10] overflow-hidden rounded-[6px] bg-ink-2 transition-opacity',
                i === active ? 'ring-2 ring-bone ring-offset-2 ring-offset-ink' : 'opacity-60 hover:opacity-100',
              )}
            >
              <ProductImage src={it.url || null} alt="" name={name} sizes="160px" />
            </button>
          ))}
        </div>
      )}

      {open && (
        <div role="dialog" aria-modal="true" aria-label={`${name} images`} className="fixed inset-0 z-[60] flex flex-col bg-ink/95" onClick={() => setOpen(false)}>
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-8">
            <span className="truncate text-[14px] text-bone-2">
              {name}
              {list.length > 1 && <span className="text-mute">, image {active + 1} of {list.length}</span>}
            </span>
            <button type="button" onClick={() => setOpen(false)} className={buttonClass('secondary', 'sm')} autoFocus>
              Close
            </button>
          </div>
          <div className="grid min-h-0 flex-1 place-items-center px-4 sm:px-8" onClick={(e) => e.stopPropagation()}>
            <div className="relative aspect-[16/10] w-[min(100%,calc((100dvh-140px)*1.6))] overflow-hidden rounded-[6px]">
              <ProductImage key={`lb-${cur.url}`} src={cur.url} alt={cur.alt} name={name} label={label} sizes="100vw" fit="contain" />
            </div>
          </div>
          {list.length > 1 && (
            <div className="flex justify-center gap-2 px-4 py-4" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => step(-1)} className={buttonClass('secondary', 'md')}>
                Previous
              </button>
              <button type="button" onClick={() => step(1)} className={buttonClass('secondary', 'md')}>
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
