'use client';
import { useEffect, useRef } from 'react';
import { collectFonts, fontFaceCss, nearestWeight, type ResolvedArtboard } from '@wkey/templates';
import { renderArtboard, type ImageLike } from '@wkey/renderer';
import { useEffectFrames } from '@/lib/effects/use-effect-frames';

let fontCssInjected = false;
/** Register the shared OFL font files once per page (same files the server renderer uses). */
export function ensureFontFaces() {
  if (fontCssInjected || typeof document === 'undefined') return;
  const el = document.createElement('style');
  el.dataset.wkeyFonts = '';
  el.textContent = fontFaceCss('/fonts');
  document.head.appendChild(el);
  fontCssInjected = true;
}

/** Ask the browser to actually fetch the faces a canvas will use (canvas text alone never triggers loading). */
function loadArtboardFonts(artboard: ResolvedArtboard) {
  if (typeof document === 'undefined' || !document.fonts) return;
  const wanted = new Set<string>(['JetBrains Mono']);
  for (const fam of collectFonts(artboard)) wanted.add(fam);
  for (const layer of artboard.layers) {
    if ((layer.type === 'text' || layer.type === 'widget') && typeof layer.fontFamily === 'string') {
      void document.fonts.load(`${nearestWeight(layer.fontFamily, layer.fontWeight ?? 400)} 32px "${layer.fontFamily}"`).catch(() => {});
    }
  }
  for (const fam of wanted) void document.fonts.load(`700 32px "${fam}"`).catch(() => {});
}

function isAnimated(artboard: ResolvedArtboard | null) {
  return !!artboard?.layers.some((l) => l.type === 'widget' || l.type === 'effect' || (l.animation && l.animation.preset !== 'none'));
}

export interface LiveCanvasProps {
  artboard: ResolvedArtboard | null;
  data?: Record<string, unknown>;
  images?: Map<string, ImageLike>;
  watermark?: boolean;
  /** target frame rate while animated (static artboards repaint at 2 fps to pick up late fonts/images) */
  fps?: number;
  /** changing this restarts the animation clock (entrance animations replay) */
  epoch?: number;
  className?: string;
  /** accessible description of what is rendered */
  label?: string;
}

/**
 * requestAnimationFrame render loop around @wkey/renderer: throttled to `fps`, paused while the tab is
 * hidden, DPR-aware, and fitted inside its parent box while keeping the artboard's aspect ratio.
 */
export function LiveCanvas({ artboard, data, images, watermark, fps = 30, epoch = 0, className, label }: LiveCanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const props = useRef({ artboard, data, images, watermark });
  props.current = { artboard, data, images, watermark };
  const startRef = useRef(0);
  // live effect layers (WebGL runtimes); layers without a frame fall back to the 2D fallback
  const renderEffects = useEffectFrames(artboard);
  const renderEffectsRef = useRef(renderEffects);
  renderEffectsRef.current = renderEffects;

  useEffect(() => {
    startRef.current = performance.now();
  }, [epoch]);

  useEffect(() => {
    ensureFontFaces();
    if (artboard) loadArtboardFonts(artboard);
  }, [artboard]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = 0;
    let fit = { w: 0, h: 0 };

    const layout = () => {
      const ab = props.current.artboard;
      if (!ab) return;
      const bw = wrap.clientWidth;
      const bh = wrap.clientHeight;
      if (!bw || !bh) return;
      const k = Math.min(bw / ab.width, bh / ab.height);
      fit = { w: Math.max(1, Math.floor(ab.width * k)), h: Math.max(1, Math.floor(ab.height * k)) };
      canvas.style.width = `${fit.w}px`;
      canvas.style.height = `${fit.h}px`;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const pw = Math.round(fit.w * dpr);
      const ph = Math.round(fit.h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    };

    const draw = () => {
      const { artboard: ab, data: d, images: imgs, watermark: wm } = props.current;
      if (!ab) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      layout();
      if (!fit.w) return;
      const time = performance.now() - startRef.current;
      renderArtboard(ctx, ab, {
        scale: canvas.width / ab.width,
        time,
        now: Date.now(),
        data: d,
        images: imgs,
        watermark: wm,
        effectFrames: renderEffectsRef.current(time),
      });
    };

    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const interval = isAnimated(props.current.artboard) ? 1000 / fps : 500;
      if (t - last < interval - 4) return;
      last = t;
      draw();
    };

    const start = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };
    const onVisibility = () => (document.hidden ? cancelAnimationFrame(raf) : start());
    const ro = new ResizeObserver(() => {
      layout();
      draw();
    });
    ro.observe(wrap);
    document.addEventListener('visibilitychange', onVisibility);
    start();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fps]);

  return (
    <div ref={wrapRef} className={className} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <canvas ref={canvasRef} role="img" aria-label={label ?? 'Live preview'} style={{ display: 'block' }} />
    </div>
  );
}
