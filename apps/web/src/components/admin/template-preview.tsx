'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EMPTY_BRAND, FONTS, collectFonts, collectImageSources, fontFaceCss, newProjectDocument, resolveArtboard, type Template } from '@wkey/templates';
import { loadImages, renderArtboard } from '@wkey/renderer';
import { cn } from '@/lib/cn';

const FONT_CSS = fontFaceCss();
const imageCache = new Map<string, HTMLImageElement>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  // asset:// refers to a user's private upload, never resolvable in the admin preview
  if (!src || src.startsWith('asset://')) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function ensureFonts(families: string[]) {
  if (typeof document === 'undefined' || !document.fonts) return;
  const loads: Promise<unknown>[] = [];
  for (const fam of families) {
    const font = FONTS.find((f) => f.family.toLowerCase() === fam.toLowerCase());
    if (!font) continue;
    for (const file of font.files) loads.push(document.fonts.load(`${file.style === 'italic' ? 'italic ' : ''}${file.weight} 32px "${font.family}"`).catch(() => null));
  }
  await Promise.all(loads);
}

/**
 * Client-side live preview with @wkey/renderer (the same renderer used for exports), so this is
 * exactly what customers will see (resolved against an empty Brand Vault = template defaults).
 */
export function TemplatePreview({ template, stale }: { template: Template | null; stale?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [artboardId, setArtboardId] = useState<string | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>({});
  const [renderMs, setRenderMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checker, setChecker] = useState(true);

  const artboard = template?.artboards.find((a) => a.id === artboardId) ?? template?.artboards[0] ?? null;
  const switchable = useMemo(() => (template?.fields ?? []).filter((f) => f.type === 'select' || f.type === 'toggle'), [template]);

  useEffect(() => {
    if (!template || !artboard || !canvas.current) return;
    let cancelled = false;
    (async () => {
      try {
        const t0 = performance.now();
        const project = Object.keys(fieldValues).length ? newProjectDocument(template.id, template.version, artboard.id, fieldValues) : null;
        const resolved = resolveArtboard(template, project, EMPTY_BRAND, { artboardId: artboard.id });
        await ensureFonts(collectFonts(resolved));
        const images = await loadImages(collectImageSources(resolved), loadImage, imageCache as Map<string, unknown>);
        if (cancelled || !canvas.current) return;
        // render at native size, capped for very large artboards (display is CSS-scaled)
        const scale = Math.min(1, 1920 / resolved.width, 1920 / resolved.height);
        const c = canvas.current;
        c.width = Math.round(resolved.width * scale);
        c.height = Math.round(resolved.height * scale);
        const ctx = c.getContext('2d');
        if (!ctx) return;
        renderArtboard(ctx, resolved, { scale, images, showPlaceholders: true, now: Date.now() });
        setRenderMs(performance.now() - t0);
        setError(null);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [template, artboard, fieldValues]);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <style>{FONT_CSS}</style>
      {template && (
        <div className="flex flex-wrap items-center gap-1.5">
          {template.artboards.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setArtboardId(a.id)}
              aria-pressed={artboard?.id === a.id}
              className={cn('h-7 rounded-[6px] px-2 text-[13px] font-medium', artboard?.id === a.id ? 'bg-ink-4 text-bone' : 'text-mute hover:bg-ink-3 hover:text-bone')}
            >
              {a.label} <span className="font-mono text-[12px] font-normal text-mute">{a.width} × {a.height}</span>
            </button>
          ))}
        </div>
      )}
      <div className={cn('relative grid min-h-48 place-items-center overflow-hidden rounded-[6px] p-3', checker ? 'checker' : 'bg-ink')}>
        {template ? (
          <canvas ref={canvas} data-testid="template-preview-canvas" className={cn('h-auto max-h-[560px] w-auto max-w-full shadow-[0_0_0_1px_#2a2a2f]', stale && 'opacity-40')} />
        ) : (
          <div className="px-6 py-16 text-center text-[14px] text-mute">Fix the errors to see a preview</div>
        )}
        {stale && template && <div className="absolute left-3 top-3 rounded-[4px] bg-ink px-2 py-0.5 text-[12px] font-semibold text-warn">Showing the last valid version</div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] tabular-nums text-mute">
        <span>
          {artboard ? `${artboard.aspect}, ${artboard.transparent ? 'transparent' : 'opaque'}, ${artboard.layers.length} layers` : ''}
          {renderMs !== null && `, rendered in ${Math.round(renderMs)} ms`}
        </span>
        <button type="button" onClick={() => setChecker((v) => !v)} className="font-medium text-bone-2 hover:text-bone">
          {checker ? 'Use dark background' : 'Use checkerboard'}
        </button>
      </div>
      {error && <div className="text-[13px] text-danger">Render error: {error}</div>}
      {switchable.length > 0 && template && (
        <div className="grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
          {switchable.map((f) =>
            f.type === 'select' ? (
              <label key={f.key} className="flex flex-col gap-1">
                <span className="text-[13px] font-medium text-bone-2">{f.label}</span>
                <select
                  value={String(fieldValues[f.key] ?? f.default ?? '')}
                  onChange={(e) => setFieldValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  className="h-8 rounded-[6px] border border-line bg-ink-2 px-2 text-[13px] text-bone outline-none focus:border-bone-2"
                >
                  {(f.options ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label key={f.key} className="flex items-center gap-2 self-end pb-1.5 text-[13px] text-bone-2">
                <input
                  type="checkbox"
                  className="accent-[#f3f1ea]"
                  checked={Boolean(fieldValues[f.key] ?? f.default ?? false)}
                  onChange={(e) => setFieldValues((v) => ({ ...v, [f.key]: e.target.checked }))}
                />
                {f.label}
              </label>
            ),
          )}
        </div>
      )}
    </div>
  );
}
