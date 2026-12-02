'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { modelFor } from '@/lib/buddy/schema';
import type { PerformanceState } from '@/lib/buddy/player';
import type { SpeakerAnchors } from '@/lib/buddy/speech-placement';
import { listenForPointer } from '@/lib/buddy/pointer';
import type { BuddyConfig } from '@/lib/buddy/schema';
import { BuddyRig } from './rig';

/** Retry delays after the 3D renderer fails (ms); the last one repeats for as long as the stream runs. */
export const RENDERER_RETRY_MS = [3_000, 10_000, 30_000, 60_000] as const;
export function rendererRetryDelay(failures: number) {
  return RENDERER_RETRY_MS[Math.min(Math.max(failures, 1), RENDERER_RETRY_MS.length) - 1];
}

type Look = BuddyConfig['look'];

/**
 * Which bodies to keep mounted, in paint order. The current body; the one already on screen while the
 * current one is still loading (so a swap never flashes the poster); and the `next` body, loading hidden
 * so it is ready the moment it is called.
 */
export function bodiesToMount(current: string | undefined, shown: string | undefined, next: string | undefined) {
  return [...new Set([shown, current, next].filter((m): m is string => !!m))];
}

/** One body's 3D renderer on its own canvas. It mounts once per body and stays mounted while needed. */
function PlayerCanvas({ manifest, label, roaming, visible, attempt, getState, onAnchors, onReady, onFail, onGone, homepage }: {
  homepage: boolean;
  manifest: string; label?: string; roaming: boolean; visible: boolean; attempt: number;
  getState: () => PerformanceState;
  onAnchors: (points: SpeakerAnchors, canvas: HTMLCanvasElement) => void;
  onReady: (manifest: string) => void; onFail: (manifest: string) => void; onGone: (manifest: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);
  const calls = useRef({ getState, onAnchors, onReady, onFail, onGone });
  calls.current = { getState, onAnchors, onReady, onFail, onGone };
  // leaving the stage: this body must load again before it can be shown
  useEffect(() => () => calls.current.onGone(manifest), [manifest]);

  useEffect(() => {
    const controller = new AbortController();
    const el = canvas.current;
    if (!el) return;
    setLoaded(false);
    const fail = (err: unknown) => {
      if (controller.signal.aborted) return;
      console.error('Buddy renderer', err);
      controller.abort(); // tear down whatever mounted; the retry gets a fresh canvas and context
      setLoaded(false);
      calls.current.onFail(manifest);
    };
    el.addEventListener('webglcontextlost', () => fail(new Error('WebGL context lost')), { signal: controller.signal });
    const pointer = listenForPointer(controller.signal);
    void import('@/lib/buddy/player').then(async ({ mountPlayer }) => {
      if (controller.signal.aborted) return;
      await mountPlayer(el, '/buddies/' + manifest, () => ({ ...calls.current.getState(), pointer: pointer() }),
        controller.signal, 'live', (points, c) => calls.current.onAnchors(points, c), homepage);
      if (!controller.signal.aborted) { setLoaded(true); calls.current.onReady(manifest); }
    }).catch(fail);
    return () => controller.abort();
  }, [manifest, attempt, homepage]);

  return <canvas ref={canvas} aria-label={label} data-model={loaded ? manifest : undefined}
    data-gel-roam={roaming || undefined} aria-hidden={!visible || undefined}
    className={`pointer-events-none absolute inset-0 h-full w-full ${visible && loaded ? '' : 'invisible'}`} />;
}

/**
 * The 3D buddy. The poster shows only on the very first load. Changing body keeps the previous body on
 * screen until the new one has rendered, and `next` loads the following body ahead of time, so a run of
 * buddies (the homepage runway) swaps without a flicker. If the renderer cannot start (no WebGL, a failed
 * GLB fetch) or the GPU drops its context mid-stream, the animated SVG buddy takes over so the stream never
 * shows a frozen image, and the 3D renderer is retried on a fresh canvas with backoff.
 */
export function ModelRig({ look, state, onAnchors, onPresented, contained = false, next, homepage = false }: { look: Look; state: PerformanceState;
  homepage?: boolean;
  onPresented?: (body: string) => void;
  onAnchors?: (points:SpeakerAnchors, canvas:Element)=>void;
  /** keep a free-roaming body (the jelly) framed in its own box, like a product shot */
  contained?: boolean;
  /** the body that comes on after this one: it loads hidden so the swap is instant */
  next?: Look }) {
  const latest = useRef(state);
  latest.current = state;
  const model = modelFor(look.body);
  const manifest = model?.manifest;
  const nextManifest = next ? modelFor(next.body)?.manifest : undefined;
  const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set());
  const [shown, setShown] = useState<string>();
  const [failures, setFailures] = useState(0);
  const [attempt, setAttempt] = useState(0);

  // each mounted body keeps its own look, so the outgoing body is not repainted in the incoming colours
  const looks = useRef(new Map<string, Look>());
  if (manifest) looks.current.set(manifest, look);
  if (next && nextManifest) looks.current.set(nextManifest, next);

  // a new body starts clean
  useEffect(() => { setFailures(0); setAttempt(0); }, [manifest]);
  // the current body goes on screen the moment it has rendered; until then the last one holds
  useEffect(() => { if (manifest && ready.has(manifest)) setShown(manifest); }, [manifest, ready]);

  const latestManifest = useRef(manifest);
  latestManifest.current = manifest;
  const forget = (m: string) => setReady((r) => { if (!r.has(m)) return r; const s = new Set(r); s.delete(m); return s; });
  const onReady = useCallback((m: string) => { setReady((r) => new Set(r).add(m)); }, []);
  const onGone = useCallback((m: string) => forget(m), []);
  const onFail = useCallback((m: string) => {
    forget(m);
    setShown((s) => (s === m ? undefined : s));
    if (m === latestManifest.current) setFailures((n) => n + 1);
  }, []);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const anchorsRef = useRef(onAnchors);
  anchorsRef.current = onAnchors;

  // after a failure, try the 3D renderer again; the SVG buddy keeps the stream alive meanwhile
  useEffect(() => {
    if (!failures) return;
    const t = setTimeout(() => setAttempt((a) => a + 1), rendererRetryDelay(failures));
    return () => clearTimeout(t);
  }, [failures]);

  const fallback = !model || failures > 0;
  useEffect(() => {
    if (fallback || (manifest && shown === manifest)) onPresented?.(look.body);
  }, [fallback, manifest, shown, look.body, onPresented]);
  const roaming = !contained && model?.stageArea === 'source';
  const fallbackRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!fallback || !onAnchors) return;
    let frame: number;
    function follow() {
      const svg = fallbackRef.current;
      if (svg) {
        const {width, height} = svg.getBoundingClientRect();
        const side = Math.min(width, height), x = width / 2, y = height / 2;
        onAnchors?.({crown:{x,y:y-side*.37}, mouth:{x,y:y+side*.09}, base:{x,y:y+side*.40}}, svg);
      }
      frame = requestAnimationFrame(follow);
    }
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [fallback, onAnchors]);
  const mounted = fallback ? [] : bodiesToMount(manifest, shown, nextManifest);
  return <div className="relative h-full w-full" data-fallback-corner={fallback && roaming ? state.homeCorner : undefined}>
    {fallback ? (
      <BuddyRig svgRef={fallbackRef} watchSide={state.gaze === 'gameplay' ? state.gameplaySide ?? 'right' : undefined}
        look={look} mood={state.mood} talking={state.talking} energy={state.energy} className="absolute inset-0 h-full w-full" />
    ) : (
      // only before anything has rendered at all; a roaming body lives small in its corner, so no poster
      !onPresented && !shown && !roaming && <img alt={model.label} src={'/buddies/' + model.poster} className="absolute inset-0 h-full w-full object-contain" />
    )}
    {mounted.map((m) => {
      const own = looks.current.get(m);
      const isCurrent = m === manifest;
      return <PlayerCanvas key={`${m}:${isCurrent ? attempt : 0}`} homepage={homepage} manifest={m} label={modelFor(own?.body ?? '')?.label}
        roaming={!contained && modelFor(own?.body ?? '')?.stageArea === 'source'} visible={m === shown} attempt={isCurrent ? attempt : 0}
        // the current body performs; the others rest in their own colours
        getState={() => {
          const s = latest.current, o = looks.current.get(m);
          if (m === latestManifest.current || !o) return s;
          return { ...s, mood: 'idle', talking: false, speechOpen: undefined, color: o.color, accent: o.accent, accessory: o.accessory };
        }}
        onAnchors={(points, canvas) => { if (shownRef.current === m) anchorsRef.current?.(points, canvas); }}
        onReady={onReady} onFail={onFail} onGone={onGone} />;
    })}
  </div>;
}
