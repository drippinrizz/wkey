'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KIND_LABELS,
  collectImageSources,
  fontFaceCss,
  nearestWeight,
  resolveArtboard,
  type BrandProfile,
  type ResolvedArtboard,
  type Template,
  type TemplateKind,
} from '@wkey/templates';
import { renderArtboard, loadImages } from '@wkey/renderer';
import { cn } from '@/lib/cn';
import { HOOK_SWATCHES, sanitizeHandle, buildDemoBrand } from './brand-demo';

export interface HookTemplate {
  id: string;
  name: string;
  kind: string;
  template: Template;
}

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
 * Homepage hook: real templates rendered live with @wkey/renderer. Typing a handle and
 * picking a color builds a BrandProfile and every preview re-resolves through the same
 * Brand Vault inheritance the studio uses.
 */
export function BrandHook({ items }: { items: HookTemplate[] }) {
  const [handle, setHandle] = useState('');
  const [color, setColor] = useState(HOOK_SWATCHES[0].hex);
  const brand = useMemo(() => buildDemoBrand(handle, color), [handle, color]);
  const studioHref = items[0] ? `/studio/new?template=${encodeURIComponent(items[0].id)}` : '/tools';

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
      <div className="lg:col-span-5 lg:pt-6">
        <h1 className="display text-[40px] sm:text-[52px]">Stream graphics you can edit in your browser</h1>
        <p className="mt-5 max-w-md text-[17px] text-bone-2">
          Overlays, stream screens, thumbnails, closing cards and OBS widgets for Twitch, YouTube and Kick. Download a PNG or paste a live link into OBS. Ten templates are free.
        </p>

        <div className="mt-8 max-w-md rounded-[8px] bg-ink-2 p-5">
          <label className="block">
            <span className="text-[14px] font-semibold">Try it with your channel name</span>
            <span className="mt-2 flex h-12 items-center rounded-[6px] border border-line bg-ink px-3 focus-within:border-bone-2">
              <span className="text-mute">@</span>
              <input
                value={handle}
                onChange={(e) => setHandle(sanitizeHandle(e.target.value))}
                placeholder="yourname"
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                maxLength={24}
                aria-label="Your channel name"
                className="h-full w-full bg-transparent pl-1 text-[16px] text-bone outline-none placeholder:text-mute-2"
              />
            </span>
          </label>
          <fieldset className="mt-4">
            <legend className="text-[14px] font-semibold">Brand color</legend>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {HOOK_SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  onClick={() => setColor(s.hex)}
                  aria-label={s.name}
                  aria-pressed={color === s.hex}
                  className={cn('size-8 rounded-full', color === s.hex ? 'ring-2 ring-bone ring-offset-2 ring-offset-ink-2' : '')}
                  style={{ background: s.hex }}
                />
              ))}
              <label className="relative grid size-8 cursor-pointer place-items-center rounded-full bg-ink-4 text-sm text-bone-2" title="Pick any color">
                +
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Pick any color" />
              </label>
            </div>
          </fieldset>
          <p className="mt-4 text-[13px] text-mute">Save your name, colors and socials once in the brand vault and every template you open starts from them.</p>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/shop" className="inline-flex h-12 items-center rounded-[6px] bg-acid px-5 text-[15px] font-semibold text-acid-ink hover:bg-acid-2">
            Browse templates
          </Link>
          <Link href={studioHref} className="inline-flex h-12 items-center rounded-[6px] bg-ink-3 px-5 text-[15px] font-semibold text-bone hover:bg-ink-4">
            Open the editor
          </Link>
        </div>
      </div>

      <div className="grid content-start gap-4 sm:grid-cols-2 lg:col-span-7">
        {items.map((it, i) => (
          <LiveCanvas key={it.id} item={it} brand={brand} index={i} wide={i === 0} />
        ))}
      </div>
    </div>
  );
}

function LiveCanvas({ item, brand, index, wide }: { item: HookTemplate; brand: BrandProfile; index: number; wide: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);
  const imagesRef = useRef<Map<string, unknown>>(new Map());
  const loadedAt = useRef(Date.now());

  const resolved = useMemo(() => resolveArtboard(item.template, null, brand), [item.template, brand]);
  const hasWidgets = resolved.layers.some((l) => l.type === 'widget');

  // track rendered width
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // fonts + images, once per template
  useEffect(() => {
    let cancelled = false;
    ensureFontFaces();
    (async () => {
      try {
        await Promise.all(fontSpecs(resolved).map((spec) => document.fonts.load(spec).catch(() => null)));
        await loadImages(collectImageSources(resolved), loadBrowserImage, imagesRef.current as Map<string, never>);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.template]);

  // draw (and tick once a second when the artboard has live widgets)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ready || !width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = (width * dpr) / resolved.width;
    canvas.width = Math.round(resolved.width * scale);
    canvas.height = Math.round(resolved.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const draw = () => renderArtboard(ctx, resolved, { scale, images: imagesRef.current as Map<string, never>, now: Date.now(), data: { loadedAt: loadedAt.current } });
    draw();
    if (!hasWidgets) return;
    const t = window.setInterval(draw, 1000);
    return () => window.clearInterval(t);
  }, [ready, width, resolved, hasWidgets]);

  const label = KIND_LABELS[item.kind as TemplateKind] ?? item.kind;
  return (
    <figure className={cn('group', wide && 'sm:col-span-2')}>
      <div ref={wrapRef} className="checker relative overflow-hidden rounded-[6px]" style={{ aspectRatio: `${resolved.width} / ${resolved.height}` }}>
        <canvas
          ref={canvasRef}
          className={cn('absolute inset-0 size-full transition-opacity duration-500', ready ? 'opacity-100' : 'opacity-0')}
          role="img"
          aria-label={`${item.name} — live ${label.toLowerCase()} preview using your handle and color`}
        />
        {!ready && <div className="absolute inset-0 grid place-items-center text-[13px] text-mute">Loading preview</div>}
      </div>
      <figcaption className="mt-2 flex items-baseline justify-between gap-3 text-[14px]">
        <Link href={`/studio/new?template=${encodeURIComponent(item.id)}`} className="truncate font-medium text-bone hover:underline hover:underline-offset-4">
          {item.name}
        </Link>
        <span className="shrink-0 text-mute">{label}</span>
      </figcaption>
    </figure>
  );
}
