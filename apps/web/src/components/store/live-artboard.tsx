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

/** Does any layer declare a loop animation? (Live widgets like timers/goals animate regardless.) */
function hasMotion(a: ResolvedArtboard): boolean {
  return a.layers.some((l) => l.type === 'widget' || Boolean((l as { animation?: unknown }).animation));
}

/**
 * A template artboard rendered live in the browser with the same renderer as exports.
 * When the artboard has loop animations or live widgets it runs an rAF loop (~30fps, paused when
 * off-screen or the tab is hidden, frozen under prefers-reduced-motion); otherwise it draws once.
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
  const [onScreen, setOnScreen] = useState(true);
  const loadedAt = useRef(Date.now());

  const resolved = useMemo(() => resolveArtboard(template, null, brand, { artboardId, forceFields: fields }), [template, brand, artboardId, fields]);
  const animated = useMemo(() => hasMotion(resolved), [resolved]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Only animate while the preview is actually on screen (saves CPU/battery when scrolled past).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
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
    // `now` = wall clock (drives countdown/clock widgets); `time` = the animation clock that drives the
    // layers' loop animations (radar sweep, scanlines, glow pulse). Both must advance for the graphics to move.
    const draw = () => renderArtboard(ctx, resolved, { scale, images: imageCache as Map<string, never>, now: Date.now(), time: performance.now(), data: { loadedAt: loadedAt.current } });
    draw();

    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !animated || !onScreen) return; // one static frame

    // Drive the renderer's time-based loop animations at ~30fps (rAF auto-pauses on hidden tabs).
    const frameMs = 1000 / 30;
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < frameMs) return;
      last = t;
      draw();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ready, width, resolved, animated, onScreen]);

  return (
    <div ref={wrapRef} className={cn('relative overflow-hidden', !plain && 'bg-ink-3', className)} style={{ aspectRatio: `${resolved.width} / ${resolved.height}` }}>
      <canvas ref={canvasRef} role="img" aria-label={label} className={cn('absolute inset-0 size-full transition-opacity duration-300', ready ? 'opacity-100' : 'opacity-0')} />
    </div>
  );
}
