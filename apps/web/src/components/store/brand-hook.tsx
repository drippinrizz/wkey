'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BrandProfileSchema,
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
import { ArrowUpRight } from './bits';

export interface HookTemplate {
  id: string;
  name: string;
  kind: string;
  template: Template;
}

export const HOOK_SWATCHES = [
  { hex: '#C6FF3D', name: 'Acid' },
  { hex: '#FF4D2E', name: 'Signal' },
  { hex: '#4061FF', name: 'Cobalt' },
  { hex: '#FF5FCB', name: 'Bubblegum' },
  { hex: '#FFD23F', name: 'Arcade gold' },
  { hex: '#2EF2FF', name: 'Ice' },
  { hex: '#F2F2EE', name: 'Bone' },
];

/** Handle input → value allowed by the Brand Vault schema. */
export function sanitizeHandle(input: string): string {
  return input.replace(/^@+/, '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 24);
}

export function buildDemoBrand(handle: string, primary: string): BrandProfile {
  const h = sanitizeHandle(handle);
  return BrandProfileSchema.parse({ name: h, handle: h, colors: { primary: /^#[0-9a-fA-F]{6}$/.test(primary) ? primary : '#C6FF3D' } });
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
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-4">
        <div className="lg:sticky lg:top-24">
          <h2 className="display text-5xl sm:text-6xl">
            Type your
            <br />
            handle<span className="text-acid">.</span>
          </h2>
          <p className="mt-4 max-w-sm text-bone-2">Watch three real templates pick it up. No account, no upload — this is the same renderer the studio exports with.</p>

          <label className="mt-8 block">
            <span className="label">Handle</span>
            <span className="mt-2 flex h-14 items-center rounded-xs border border-line-2 bg-ink-2 px-4 transition-colors focus-within:border-acid">
              <span className="font-mono text-lg text-mute">@</span>
              <input
                value={handle}
                onChange={(e) => setHandle(sanitizeHandle(e.target.value))}
                placeholder="yourhandle"
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                maxLength={24}
                aria-label="Your handle"
                className="h-full w-full bg-transparent pl-1 font-mono text-lg text-bone outline-none placeholder:text-mute-2"
              />
            </span>
          </label>

          <fieldset className="mt-6">
            <legend className="label">Primary color</legend>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {HOOK_SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  onClick={() => setColor(s.hex)}
                  aria-label={s.name}
                  aria-pressed={color === s.hex}
                  className={cn('size-9 rounded-xs border transition-transform hover:-translate-y-0.5', color === s.hex ? 'border-bone ring-2 ring-bone ring-offset-2 ring-offset-ink' : 'border-line-2')}
                  style={{ background: s.hex }}
                />
              ))}
              <label className="relative grid size-9 cursor-pointer place-items-center rounded-xs border border-dashed border-line-2 font-mono text-sm text-mute hover:border-bone hover:text-bone" title="Custom color">
                +
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Custom color" />
              </label>
            </div>
          </fieldset>

          <div className="mt-8 border-t border-line pt-6">
            <div className="label text-acid">Brand Vault</div>
            <p className="mt-2 max-w-sm text-sm text-mute">
              Save your handle, colors, fonts, socials and schedule once. Every thumbnail, screen, overlay, widget and media kit inherits them.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={studioHref} className="inline-flex h-10 items-center gap-2 rounded-xs bg-acid px-4 font-mono text-[12px] uppercase tracking-[0.12em] text-acid-ink hover:bg-bone">
                Open in studio <ArrowUpRight />
              </Link>
              <Link href="/brand" className="inline-flex h-10 items-center rounded-xs border border-line-2 px-4 font-mono text-[12px] uppercase tracking-[0.12em] text-bone hover:border-bone">
                Set up Brand Vault
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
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
    <figure className={cn('group animate-rise', wide && 'sm:col-span-2')} style={{ animationDelay: `${index * 90}ms` }}>
      <div ref={wrapRef} className="checker relative overflow-hidden rounded-xs border border-line" style={{ aspectRatio: `${resolved.width} / ${resolved.height}` }}>
        <canvas ref={canvasRef} className={cn('absolute inset-0 size-full transition-opacity duration-500', ready ? 'opacity-100' : 'opacity-0')} role="img" aria-label={`${item.name} — live ${label.toLowerCase()} preview using your handle and color`} />
        {!ready && <div className="label absolute inset-0 grid place-items-center">Rendering…</div>}
      </div>
      <figcaption className="mt-2.5 flex items-center justify-between gap-3">
        <span className="label truncate">
          <span className="text-acid">{String(index + 1).padStart(2, '0')}</span> — {label} · {resolved.width}×{resolved.height}
        </span>
        <Link href={`/studio/new?template=${encodeURIComponent(item.id)}`} className="label flex shrink-0 items-center gap-1 text-bone-2 hover:text-acid">
          {item.name} <ArrowUpRight className="size-3" />
        </Link>
      </figcaption>
    </figure>
  );
}
