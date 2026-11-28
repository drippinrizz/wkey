'use client';
import { useEffect, useRef, useState } from 'react';
import type { BrandProfile, ProjectDocument, ResolveOptions, Template } from '@wkey/templates';
import { renderPreview } from '@/lib/studio/client';
import { cn } from '@/lib/cn';

/**
 * Client-side mini render of a template + document + brand. Lazy: draws when scrolled into view,
 * re-draws (debounced) when inputs change. Transparent artboards sit on a checkerboard.
 */
export function ArtboardPreview({
  template,
  doc,
  brand,
  resolve,
  width,
  className,
  watermark,
  time,
  eager,
  label,
  onRendered,
}: {
  template: Template;
  doc: ProjectDocument | null;
  brand: BrandProfile | null;
  resolve?: ResolveOptions;
  /** CSS render width (px); the canvas scales to its box */
  width: number;
  className?: string;
  watermark?: boolean;
  time?: number;
  eager?: boolean;
  label?: string;
  onRendered?: (canvas: HTMLCanvasElement) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(!!eager);
  const [state, setState] = useState<'idle' | 'ready' | 'error'>('idle');
  const ab = template.artboards.find((a) => a.id === (resolve?.artboardId ?? doc?.artboardId)) ?? template.artboards[0];

  useEffect(() => {
    if (visible || !ref.current) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setVisible(true), { rootMargin: '200px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible]);

  const key = JSON.stringify([doc, brand, resolve, width, watermark, time]);
  useEffect(() => {
    if (!visible || !ref.current) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (!ref.current) return;
      renderPreview(ref.current, template, doc, brand, { width, resolve, watermark, time, showPlaceholders: true })
        .then(() => {
          if (cancelled) return;
          setState('ready');
          if (ref.current) onRendered?.(ref.current);
        })
        .catch(() => !cancelled && setState('error'));
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, key, template]);

  return (
    <div className={cn('relative overflow-hidden', ab.transparent && 'checker', className)} style={{ aspectRatio: `${ab.width} / ${ab.height}` }}>
      <canvas ref={ref} role="img" aria-label={label ?? `${template.name} preview`} className={cn('block h-full w-full transition-opacity duration-300', state === 'ready' ? 'opacity-100' : 'opacity-0')} />
      {state !== 'ready' && <div className={cn('absolute inset-0', state === 'error' ? 'grid place-items-center font-mono text-[10px] uppercase text-mute' : 'animate-pulse bg-ink-3')}>{state === 'error' ? 'Preview unavailable' : null}</div>}
    </div>
  );
}
