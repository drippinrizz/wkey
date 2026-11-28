'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getArtboard, resolveArtboard, type BrandProfile, type Layer, type ProjectDocument, type ResolvedArtboard, type Template, type TextLayer } from '@wkey/templates';
import { hitTest, layerAabb, layoutText, renderArtboard, toLocalPoint } from '@wkey/renderer';
import { fontSpecs, fontsReadySync, imagesFor, loadArtboardFonts } from '@/lib/studio/client';
import { boundTextField, editedLayers, layerCan, patchLayer, setFieldValue, setLayerBox } from '@/lib/studio/doc-ops';
import { useEffectFrames } from '@/lib/effects/use-effect-frames';
import { cn } from '@/lib/cn';

export interface StageProps {
  template: Template;
  doc: ProjectDocument;
  /** brand to resolve with (null when brand sync is off / anonymous) */
  brand: BrandProfile | null;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  zoom: number;
  onZoom: (z: number) => void;
  /** increment to re-fit the artboard into the viewport */
  fitSignal: number;
  preview: boolean;
  showGuides: boolean;
  watermark: boolean;
  /** animation time (closing cards); undefined = settled */
  time?: number;
  /** live widgets tick (stream screens) */
  live?: boolean;
  change: (next: ProjectDocument, coalesce?: string) => void;
  seal: () => void;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
}

type Drag =
  | { kind: 'move'; id: string; startDoc: ProjectDocument; start: { x: number; y: number }; layer: Layer; gid: string }
  | { kind: 'resize'; id: string; startDoc: ProjectDocument; corner: number; layer: Layer; gid: string }
  | { kind: 'rotate'; id: string; startDoc: ProjectDocument; layer: Layer; gid: string };

const SNAP_PX = 6;
const MAX_BACKING = 5200;

let measureCtx: CanvasRenderingContext2D | null = null;
function measureContext() {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  return measureCtx!;
}

export function CanvasStage(props: StageProps) {
  const { template, doc, brand, selectedId, onSelect, zoom, onZoom, fitSignal, preview, showGuides, watermark, time, live, change, seal, editingId, setEditingId } = props;
  const viewport = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [redraw, setRedraw] = useState(0);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [snapLines, setSnapLines] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const drag = useRef<Drag | null>(null);
  const [tick, setTick] = useState(0);
  // countdown widgets without a target count down from when the editor opened (like the OBS source)
  const loadedAt = useRef(Date.now());
  const awaitedFonts = useRef(new Set<string>());

  const artboard = getArtboard(template, doc.artboardId);
  const resolved: ResolvedArtboard = useMemo(() => resolveArtboard(template, doc, brand, { artboardId: artboard.id }), [template, doc, brand, artboard.id]);
  const edited = useMemo(() => editedLayers(template, doc, artboard.id), [template, doc, artboard.id]);
  const W = resolved.width;
  const H = resolved.height;

  /* ---------------------------------------------------------------- fit */
  const fit = useCallback(() => {
    const el = viewport.current;
    if (!el) return;
    const pad = el.clientWidth < 640 ? 24 : 72;
    const z = Math.min((el.clientWidth - pad) / W, (el.clientHeight - pad) / H);
    onZoom(Math.max(0.05, Math.min(4, z)));
  }, [W, H, onZoom]);
  useLayoutEffect(() => {
    fit();
  }, [fit, fitSignal]);
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  // ctrl/⌘ + wheel / pinch zoom
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      onZoom(Math.max(0.05, Math.min(4, zoom * Math.exp(-e.deltaY * 0.0025))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoom, onZoom]);

  // live effect layers (WebGL runtimes); layers without a frame draw their 2D fallback
  const renderEffects = useEffectFrames(resolved);
  const hasEffects = useMemo(() => resolved.layers.some((l) => l.type === 'effect'), [resolved]);

  // live widgets (countdowns / rotators) and effect layers: tick while they should move
  useEffect(() => {
    if (!live && !hasEffects) return;
    const iv = setInterval(() => setTick((t) => t + 1), live ? 250 : 100);
    return () => clearInterval(iv);
  }, [live, hasEffects]);

  /* ---------------------------------------------------------------- draw */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // await each distinct font set once (a face that never loads must not cause a redraw loop)
    if (!fontsReadySync(resolved)) {
      const key = fontSpecs(resolved).join('|');
      if (!awaitedFonts.current.has(key)) {
        awaitedFonts.current.add(key);
        void loadArtboardFonts(resolved).then(() => setRedraw((r) => r + 1));
      }
    }
    const images = imagesFor(resolved, () => setRedraw((r) => r + 1));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let scale = zoom * dpr;
    if (W * scale > MAX_BACKING) scale = MAX_BACKING / W;
    if (H * scale > MAX_BACKING) scale = Math.min(scale, MAX_BACKING / H);
    const bw = Math.max(1, Math.round(W * scale));
    const bh = Math.max(1, Math.round(H * scale));
    const raf = requestAnimationFrame(() => {
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderArtboard(ctx, resolved, {
        scale,
        images,
        time: live ? performance.now() : time,
        data: { loadedAt: loadedAt.current },
        watermark,
        showPlaceholders: !preview,
        hideLayerIds: editingId ? new Set([editingId]) : undefined,
        // effects keep their own clock so they animate in the editor even outside live preview
        effectFrames: renderEffects(live ? performance.now() : time ?? performance.now()),
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [resolved, zoom, W, H, time, watermark, preview, editingId, redraw, tick, live]);

  /* ---------------------------------------------------------------- geometry */
  const toArt = (e: { clientX: number; clientY: number }) => {
    const r = overlayRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
  };
  const pickable = (l: Layer) => !l.locked && l.visible !== false;
  const layerById = (id: string | null) => (id ? edited.find((l) => l.id === id) ?? null : null);
  const resolvedById = (id: string | null) => (id ? resolved.layers.find((l) => l.id === id) ?? null : null);

  const onPointerDown = (e: React.PointerEvent) => {
    if (preview || e.button !== 0) return;
    if (editingId) return;
    const p = toArt(e);
    const hit = hitTest(resolved.layers, p, pickable);
    if (!hit) {
      onSelect(null);
      return;
    }
    onSelect(hit.id);
    const layer = layerById(hit.id);
    if (layer && layerCan(template, doc, artboard.id, hit.id, 'transform')) {
      drag.current = { kind: 'move', id: hit.id, startDoc: doc, start: p, layer, gid: `${hit.id}:${Date.now()}` };
      (e.target as Element).setPointerCapture?.(e.pointerId);
    }
  };

  const startHandle = (e: React.PointerEvent, kind: 'resize' | 'rotate', corner = 0) => {
    e.stopPropagation();
    e.preventDefault();
    const layer = layerById(selectedId);
    if (!layer || !selectedId) return;
    drag.current = kind === 'resize' ? { kind, id: selectedId, startDoc: doc, corner, layer, gid: `${selectedId}:${Date.now()}` } : { kind, id: selectedId, startDoc: doc, layer, gid: `${selectedId}:${Date.now()}` };
    overlayRef.current?.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const p = toArt(e);
    if (!d) {
      if (!preview && e.pointerType === 'mouse') setHoverId(hitTest(resolved.layers, p, pickable)?.id ?? null);
      return;
    }
    const L = d.layer;
    if (d.kind === 'move') {
      let dx = p.x - d.start.x;
      let dy = p.y - d.start.y;
      if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
      const box = layerAabb({ ...L, x: L.x + dx, y: L.y + dy });
      const th = SNAP_PX / zoom;
      const v: number[] = [];
      const h: number[] = [];
      if (!e.altKey) {
        const snap = (edges: number[], targets: number[], out: number[]) => {
          let best: number | null = null;
          for (const t of targets) for (const ed of edges) if (Math.abs(t - ed) <= th && (best === null || Math.abs(t - ed) < Math.abs(best))) best = t - ed;
          if (best !== null) for (const t of targets) for (const ed of edges) if (Math.abs(t - (ed + best)) < 0.5) out.push(t);
          return best ?? 0;
        };
        dx += snap([box.x, box.x + box.width / 2, box.x + box.width], [0, W / 2, W], v);
        dy += snap([box.y, box.y + box.height / 2, box.y + box.height], [0, H / 2, H], h);
      }
      setSnapLines({ v, h });
      change(setLayerBox(template, d.startDoc, artboard.id, d.id, { x: L.x + dx, y: L.y + dy }), `drag:${d.gid}`);
    } else if (d.kind === 'resize') {
      const local = toLocalPoint(L, p);
      const corners = [
        { x: 0, y: 0 },
        { x: L.width, y: 0 },
        { x: L.width, y: L.height },
        { x: 0, y: L.height },
      ];
      const opp = corners[(d.corner + 2) % 4];
      let nw = Math.max(4, Math.abs(local.x - opp.x));
      let nh = Math.max(4, Math.abs(local.y - opp.y));
      const sx = local.x >= opp.x ? 1 : -1;
      const sy = local.y >= opp.y ? 1 : -1;
      const keepAspect = e.shiftKey !== (L.type === 'image' || L.type === 'vector');
      if (keepAspect && L.width > 0 && L.height > 0) {
        const s = Math.max(nw / L.width, nh / L.height);
        nw = L.width * s;
        nh = L.height * s;
      }
      const far = { x: opp.x + sx * nw, y: opp.y + sy * nh };
      const lcx = (opp.x + far.x) / 2 - L.width / 2;
      const lcy = (opp.y + far.y) / 2 - L.height / 2;
      const a = ((L.rotation || 0) * Math.PI) / 180;
      const cx = L.x + L.width / 2 + lcx * Math.cos(a) - lcy * Math.sin(a);
      const cy = L.y + L.height / 2 + lcx * Math.sin(a) + lcy * Math.cos(a);
      change(setLayerBox(template, d.startDoc, artboard.id, d.id, { x: cx - nw / 2, y: cy - nh / 2, width: nw, height: nh }), `drag:${d.gid}`);
    } else {
      const cx = L.x + L.width / 2;
      const cy = L.y + L.height / 2;
      let deg = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      else if (Math.abs(((deg % 90) + 90) % 90) < 2) deg = Math.round(deg / 90) * 90;
      change(setLayerBox(template, d.startDoc, artboard.id, d.id, { rotation: deg }), `drag:${d.gid}`);
    }
  };

  const endDrag = () => {
    if (drag.current) {
      drag.current = null;
      seal();
      setSnapLines({ v: [], h: [] });
    }
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if (preview) return;
    const hit = hitTest(resolved.layers, toArt(e), pickable);
    if (hit?.type === 'text' && layerCan(template, doc, artboard.id, hit.id, 'content')) {
      onSelect(hit.id);
      setEditingId(hit.id);
    }
  };

  /* ---------------------------------------------------------------- render */
  const sel = !preview ? layerById(selectedId) : null;
  const selVisible = sel && resolvedById(sel.id);
  const hover = !preview && hoverId && hoverId !== selectedId ? layerById(hoverId) : null;
  const canTransform = !!sel && layerCan(template, doc, artboard.id, sel.id, 'transform');
  const boxStyle = (l: Layer) => ({ left: l.x * zoom, top: l.y * zoom, width: l.width * zoom, height: l.height * zoom, transform: `rotate(${l.rotation || 0}deg)` });

  return (
    <div ref={viewport} className="relative min-h-0 flex-1 overflow-auto bg-ink" data-testid="stage-viewport">
      <div className="grid min-h-full min-w-full place-items-center p-6 sm:p-9" style={{ width: 'max-content', height: 'max-content' }}>
        {/* hairline edge so dark artboards don't melt into the dark canvas */}
        <div className="relative shadow-[0_0_0_1px_rgb(255_255_255/0.06)]" style={{ width: W * zoom, height: H * zoom }}>
          <div className={cn('absolute inset-0', resolved.transparent && 'checker')} />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ width: W * zoom, height: H * zoom }} data-testid="stage-canvas" />
          {/* guides */}
          {showGuides && !preview && (
            <div className="pointer-events-none absolute inset-0">
              {artboard.guides.map((g, i) => (
                <div key={i} className={cn('absolute border border-dashed', g.kind === 'webcam' ? 'border-cobalt' : g.kind === 'chat' ? 'border-bubble' : g.kind === 'obscured' ? 'border-signal' : 'border-bone-2/70')} style={{ left: g.x * zoom, top: g.y * zoom, width: g.width * zoom, height: g.height * zoom }}>
                  <span className={cn('absolute left-0 top-0 -translate-y-full whitespace-nowrap rounded-t-[3px] px-1.5 py-0.5 text-[11px] font-medium leading-4', g.kind === 'webcam' ? 'bg-cobalt text-bone' : g.kind === 'chat' ? 'bg-bubble text-ink' : g.kind === 'obscured' ? 'bg-signal text-ink' : 'bg-bone-2 text-ink')}>{g.label}</span>
                </div>
              ))}
            </div>
          )}
          {/* interaction overlay */}
          <div
            ref={overlayRef}
            className={cn('absolute inset-0 touch-none', !preview && 'cursor-default')}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={() => setHoverId(null)}
            onDoubleClick={onDoubleClick}
            data-testid="stage-overlay"
          >
            {snapLines.v.map((x, i) => (
              <div key={`v${i}`} className="pointer-events-none absolute top-0 h-full w-px bg-bubble" style={{ left: x * zoom }} />
            ))}
            {snapLines.h.map((y, i) => (
              <div key={`h${i}`} className="pointer-events-none absolute left-0 h-px w-full bg-bubble" style={{ top: y * zoom }} />
            ))}
            {hover && <div className="pointer-events-none absolute border border-acid/50" style={boxStyle(hover)} />}
            {sel && !editingId && (
              <div className={cn('pointer-events-none absolute border', selVisible ? 'border-acid' : 'border-dashed border-mute')} style={boxStyle(sel)} data-testid="selection-box">
                {canTransform &&
                  [0, 1, 2, 3].map((c) => (
                    <span
                      key={c}
                      onPointerDown={(e) => startHandle(e, 'resize', c)}
                      data-testid={`handle-${c}`}
                      className={cn('pointer-events-auto absolute size-2.5 border border-acid bg-ink', c === 0 && '-left-[5px] -top-[5px] cursor-nwse-resize', c === 1 && '-right-[5px] -top-[5px] cursor-nesw-resize', c === 2 && '-bottom-[5px] -right-[5px] cursor-nwse-resize', c === 3 && '-bottom-[5px] -left-[5px] cursor-nesw-resize')}
                    />
                  ))}
                {canTransform && (
                  <>
                    <span className="absolute left-1/2 -top-5 h-5 w-px bg-acid/60" />
                    <span onPointerDown={(e) => startHandle(e, 'rotate')} data-testid="handle-rotate" title="Rotate (shift = 15°)" className="pointer-events-auto absolute left-1/2 -top-7 size-3 -translate-x-1/2 cursor-grab rounded-full border border-acid bg-ink" />
                  </>
                )}
                <span className="absolute -bottom-6 left-0 whitespace-nowrap rounded-[4px] bg-ink-4 px-1.5 font-mono text-[11px] leading-5 text-bone-2">
                  {Math.round(sel.width)} × {Math.round(sel.height)}
                  {sel.rotation ? ` · ${Math.round(sel.rotation)}°` : ''}
                </span>
              </div>
            )}
            {editingId && <InlineText key={editingId} {...props} resolved={resolved} artboardId={artboard.id} />}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Inline textarea positioned over a text layer while editing. */
function InlineText({ template, doc, zoom, change, seal, editingId, setEditingId, resolved, artboardId }: StageProps & { resolved: ResolvedArtboard; artboardId: string }) {
  const raw = editedLayers(template, doc, artboardId).find((l) => l.id === editingId) as TextLayer | undefined;
  const res = resolved.layers.find((l) => l.id === editingId) as TextLayer | undefined;
  const field = raw ? boundTextField(raw) : null;
  const initial = field ? String(resolved.values[field] ?? '') : (raw?.text ?? '');
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  if (!raw || !res) return null;
  const layout = layoutText(measureContext(), res);
  const commit = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save && value !== initial) {
      const next = field ? setFieldValue(template, doc, field, value) : patchLayer(template, doc, artboardId, raw.id, { text: value });
      change(next);
      seal();
    }
    setEditingId(null);
  };
  const color = typeof res.fill === 'string' ? res.fill : '#F2F2EE';
  const maxLen = field ? template.fields.find((f) => f.key === field)?.maxLength : undefined;
  return (
    <textarea
      ref={ref}
      value={value}
      maxLength={maxLen ?? 2000}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => commit(true)}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') commit(false);
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) commit(true);
      }}
      data-testid="inline-text"
      aria-label="Edit text"
      className="absolute resize-none overflow-hidden border border-acid bg-ink/40 p-0 caret-acid outline-none"
      style={{
        left: res.x * zoom,
        top: res.y * zoom,
        width: res.width * zoom,
        height: Math.max(res.height, layout.blockHeight) * zoom,
        transform: `rotate(${res.rotation || 0}deg)`,
        fontFamily: `"${String(res.fontFamily)}"`,
        fontWeight: res.fontWeight,
        fontStyle: res.italic ? 'italic' : 'normal',
        fontSize: layout.fontSize * zoom,
        lineHeight: res.lineHeight,
        letterSpacing: `${res.letterSpacing}em`,
        textAlign: res.align,
        textTransform: res.transform === 'none' ? undefined : res.transform,
        color,
        paddingTop: res.verticalAlign === 'middle' ? Math.max(0, (res.height - layout.blockHeight) / 2) * zoom : res.verticalAlign === 'bottom' ? Math.max(0, res.height - layout.blockHeight) * zoom : 0,
      }}
    />
  );
}
