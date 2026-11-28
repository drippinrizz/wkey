'use client';
import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { ProductImage } from './product-image';

export interface GalleryItem {
  url: string;
  alt: string;
}

/** Product gallery: main stage + thumbnails, click to open a simple keyboard-friendly lightbox. */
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
        className={cn('group relative block aspect-[16/10] w-full overflow-hidden rounded-xs border border-line bg-ink-2', cur.url ? 'cursor-zoom-in' : 'cursor-default')}
        aria-label={cur.url ? `Enlarge image: ${cur.alt}` : cur.alt}
      >
        <ProductImage
          key={cur.url || 'none'}
          src={cur.url || null}
          alt={cur.alt}
          name={name}
          style={style}
          label={label}
          index={`${String(active + 1).padStart(2, '0')}/${String(list.length).padStart(2, '0')}`}
          sizes="(min-width: 1024px) 58vw, 100vw"
          preload={active === 0}
        />
        {cur.url && <span className="label absolute bottom-3 right-3 rounded-xs bg-ink/85 px-2 py-1 text-bone opacity-0 transition-opacity group-hover:opacity-100">Zoom +</span>}
      </button>
      {list.length > 1 && (
        <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5">
          {list.map((it, i) => (
            <button
              key={it.url + i}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}: ${it.alt}`}
              aria-current={i === active ? 'true' : undefined}
              className={cn('relative aspect-[16/10] overflow-hidden rounded-xs border transition-colors', i === active ? 'border-acid' : 'border-line hover:border-line-2')}
            >
              <ProductImage src={it.url || null} alt="" name={name} style={style} label=" " index={String(i + 1).padStart(2, '0')} sizes="160px" />
            </button>
          ))}
        </div>
      )}

      {open && (
        <div role="dialog" aria-modal="true" aria-label={`${name} images`} className="fixed inset-0 z-[60] flex flex-col bg-ink/95 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="flex items-center justify-between px-4 py-4 sm:px-8">
            <span className="label">
              {name} — {active + 1} / {list.length}
            </span>
            <button type="button" onClick={() => setOpen(false)} className="label rounded-xs border border-line-2 px-3 py-2 text-bone hover:border-acid" autoFocus>
              Close ✕
            </button>
          </div>
          <div className="relative grid min-h-0 flex-1 place-items-center px-4 pb-8 sm:px-20" onClick={(e) => e.stopPropagation()}>
            <div className="relative aspect-[16/10] w-[min(100%,calc((100dvh-120px)*1.6))] overflow-hidden rounded-xs">
              <ProductImage key={`lb-${cur.url}`} src={cur.url} alt={cur.alt} name={name} style={style} label={label} sizes="100vw" fit="contain" />
            </div>
            {list.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous image"
                  className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-line-2 bg-ink text-bone hover:border-acid sm:left-6"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next image"
                  className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-line-2 bg-ink text-bone hover:border-acid sm:right-6"
                >
                  →
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
