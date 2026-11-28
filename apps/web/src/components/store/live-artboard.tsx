'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { collectImageSources, fontFaceCss, nearestWeight, resolveArtboard, type BrandProfile, type ResolvedArtboard, type Template } from '@wkey/templates';
import { renderArtboard, loadImages } from '@wkey/renderer';
import { cn } from '@/lib/cn';

let fontsInjected = false;
function ensureFontFaces() {
  if (fontsInjected || typeof document === 'undefined') return;
  const el = document.createElement('style');
  el.dataset.wkFonts = '';
  el.textContent = fontFaceCss('/fonts');
  document.head.appendChild(el);
  fontsInjected = true;
}

function fontSpecs(a: ResolvedArtboard): string[] {
  const out = new Set<string>();
  for (const l of a.layers) {
    if ((l.type === 'text' || l.type === 'widget') && typeof l.fontFamily === 'string') {
      const italic = l.type === 'text' && l.italic ? 'italic ' : '';
      out.add(`${italic}${nearestWeight(l.fontFamily, l.fontWeight ?? 400)} 40px "${l.fontFamily}"`);
    }
  }
  return [...out];
}

const imageCache = new Map<string, unknown>();
function loadBrowserImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * A template artboard rendered live in the browser with the same renderer as exports.
 * Re-renders when the brand changes; ticks once a second when it contains live widgets.
 */
export function LiveArtboard({
  template,
  artboardId,
  brand,
  fields,
  plain = false,
  className,
  label,
}: {
  template: Template;
  artboardId?: string;
  brand: BrandProfile | null;
  /** field overrides for the preview (resolve-time forceFields) */
  fields?: Record<string, unknown>;
  /** no backdrop behind transparent artboards (e.g. widgets shown on their own card) */
  plain?: boolean;
  className?: string;
  label: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);
  const loadedAt = useRef(Date.now());

  const resolved = useMemo(() => resolveArtboard(template, null, brand, { artboardId, forceFields: fields }), [template, brand, artboardId, fields]);
  const hasWidgets = resolved.layers.some((l) => l.type === 'widget');

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    ensureFontFaces();
    (async () => {
      try {
        await Promise.all(fontSpecs(resolved).map((spec) => document.fonts.load(spec).catch(() => null)));
        await loadImages(collectImageSources(resolved), loadBrowserImage, imageCache as Map<string, never>);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, artboardId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ready || !width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = (width * dpr) / resolved.width;
    canvas.width = Math.round(resolved.width * scale);
    canvas.height = Math.round(resolved.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const draw = () =>
      renderArtboard(ctx, resolved, {
        scale,
        images: imageCache as Map<string, never>,
        now: Date.now(),
        time: Date.now() - loadedAt.current,
        data: { loadedAt: loadedAt.current },
      });
    draw();
    if (!hasWidgets) return;
    // widgets advance on their animation clock (rotators cross-fade), so tick fast enough to read as motion
    const t = window.setInterval(draw, 66);
    return () => window.clearInterval(t);
  }, [ready, width, resolved, hasWidgets]);

  return (
    <div ref={wrapRef} className={cn('relative overflow-hidden', !plain && 'bg-ink-3', className)} style={{ aspectRatio: `${resolved.width} / ${resolved.height}` }}>
      <canvas ref={canvasRef} role="img" aria-label={label} className={cn('absolute inset-0 size-full transition-opacity duration-300', ready ? 'opacity-100' : 'opacity-0')} />
    </div>
  );
}
