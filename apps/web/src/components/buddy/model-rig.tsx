'use client';
import { useEffect, useRef, useState } from 'react';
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

/**
 * The 3D buddy. The poster shows only while the model loads. If the renderer cannot start (no WebGL,
 * a failed GLB fetch) or the GPU drops its context mid-stream, the animated SVG buddy takes over so the
 * stream never shows a frozen image, and the 3D renderer is retried on a fresh canvas with backoff.
 */
export function ModelRig({ look, state, onAnchors, contained = false }: { look: BuddyConfig['look']; state: PerformanceState;
  onAnchors?: (points:SpeakerAnchors, canvas:HTMLCanvasElement)=>void;
  /** keep a free-roaming body (the jelly) framed in its own box, like a product shot */
  contained?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(state);
  latest.current = state;
  const model = modelFor(look.body);
  const manifest = model?.manifest;
  const [loaded, setLoaded] = useState<string>();
  const [failures, setFailures] = useState(0);
  const [attempt, setAttempt] = useState(0);

  // a new body starts clean
  useEffect(() => { setFailures(0); setAttempt(0); }, [manifest]);

  useEffect(() => {
    const controller = new AbortController();
    const el = canvas.current;
    if (!el || !manifest) return;
    const fail = (err: unknown) => {
      if (controller.signal.aborted) return;
      console.error('Buddy renderer', err);
      controller.abort(); // tear down whatever mounted; the retry gets a fresh canvas and context
      setLoaded(undefined);
      setFailures((n) => n + 1);
    };
    el.addEventListener('webglcontextlost', () => fail(new Error('WebGL context lost')), { signal: controller.signal });
    const pointer = listenForPointer(controller.signal);
    void import('@/lib/buddy/player').then(async ({ mountPlayer }) => {
      if (controller.signal.aborted) return;
      await mountPlayer(el, '/buddies/'+manifest, () => ({ ...latest.current, pointer:pointer() }), controller.signal, 'live', onAnchors);
      if (!controller.signal.aborted) { setLoaded(manifest); setFailures(0); }
    }).catch(fail);
    return () => controller.abort();
  }, [manifest, onAnchors, attempt]);

  // after a failure, try the 3D renderer again; the SVG buddy keeps the stream alive meanwhile
  useEffect(() => {
    if (!failures) return;
    const t = setTimeout(() => setAttempt((a) => a + 1), rendererRetryDelay(failures));
    return () => clearTimeout(t);
  }, [failures]);

  const ready = Boolean(manifest) && loaded === manifest;
  const roaming = !contained && model?.stageArea === 'source';
  const fallback = !model || failures > 0;
  return <div className="relative h-full w-full">
    {fallback ? (
      <BuddyRig look={look} mood={state.mood} talking={state.talking} energy={state.energy} className="absolute inset-0 h-full w-full" />
    ) : (
      // A roaming body lives at a small size in its corner, so a full-box poster would flash big then shrink.
      !ready && !roaming && <img alt={model.label} src={'/buddies/'+model.poster} className="absolute inset-0 h-full w-full object-contain" />
    )}
    {manifest && <canvas key={`${manifest}:${attempt}`} ref={canvas} aria-label={model?.label} data-model={loaded}
      data-gel-roam={roaming || undefined}
      className={`pointer-events-none absolute inset-0 h-full w-full ${ready ? '' : 'invisible'}`} />}
  </div>;
}
