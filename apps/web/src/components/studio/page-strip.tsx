'use client';
import { useEffect, useRef } from 'react';
import type { BrandProfile, ProjectDocument, Template } from '@wkey/templates';
import { ArtboardPreview } from './artboard-preview';
import { cn } from '@/lib/cn';

/**
 * Document mode page strip: one live thumbnail per artboard (slide / page). Click to edit that page.
 * Horizontal and scrollable on every screen size; the current page scrolls into view.
 */
export function PageStrip({ template, doc, brand, current, onSelect }: { template: Template; doc: ProjectDocument; brand: BrandProfile | null; current: string; onSelect: (artboardId: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(`[data-page="${CSS.escape(current)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [current]);
  // thumbnails share a height so slides and pages line up
  const thumbH = 84;
  return (
    <div className="shrink-0 border-t border-line bg-ink-2" data-testid="page-strip">
      <div ref={ref} className="flex gap-2 overflow-x-auto overscroll-x-contain px-3 py-2.5 [scrollbar-width:thin]" role="tablist" aria-label="Pages">
        {template.artboards.map((a, i) => {
          const active = a.id === current;
          const w = Math.round((a.width / a.height) * thumbH);
          return (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Page ${i + 1}: ${a.label}`}
              data-page={a.id}
              onClick={() => onSelect(a.id)}
              className={cn('group flex shrink-0 flex-col gap-1 rounded-xs p-1 text-left outline-none focus-visible:ring-1 focus-visible:ring-acid', active ? 'bg-ink-4' : 'hover:bg-ink-3')}
            >
              <div className={cn('overflow-hidden rounded-[2px] ring-1', active ? 'ring-2 ring-acid' : 'ring-line group-hover:ring-line-2')} style={{ width: w, height: thumbH }}>
                <ArtboardPreview template={template} doc={doc} brand={brand} resolve={{ artboardId: a.id }} width={Math.min(320, w * 2)} label={`${template.name}, ${a.label}`} />
              </div>
              <span className={cn('max-w-full truncate text-[12px]', active ? 'text-bone' : 'text-bone-2')} style={{ width: w }}>
                {a.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
