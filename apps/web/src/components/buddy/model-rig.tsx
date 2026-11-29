'use client';
import { useEffect, useRef, useState } from 'react';
import { modelFor } from '@/lib/buddy/schema';
import type { PerformanceState } from '@/lib/buddy/player';
import type { SpeakerAnchors } from '@/lib/buddy/speech-placement';
import { listenForPointer } from '@/lib/buddy/pointer';
import type { BuddyConfig } from '@/lib/buddy/schema';

export function ModelRig({ look, state, onAnchors }: { look: BuddyConfig['look']; state: PerformanceState;
  onAnchors?: (points:SpeakerAnchors, canvas:HTMLCanvasElement)=>void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(state);
  latest.current = state;
  const model = modelFor(look.body);
  const manifest = model?.manifest;
  const [loaded, setLoaded] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    const el = canvas.current;
    if (el && manifest) {
      const pointer = listenForPointer(controller.signal);
      void import('@/lib/buddy/player').then(async ({ mountPlayer }) => {
        if (controller.signal.aborted) return;
        await mountPlayer(el, '/buddies/'+manifest, () => ({ ...latest.current, pointer:pointer() }), controller.signal, 'live', onAnchors);
        if (!controller.signal.aborted) setLoaded(manifest);
      }).catch((err) => {
        if (!controller.signal.aborted) { console.error('Buddy renderer',err); setLoaded(undefined); }
      });
    }
    return () => controller.abort();
  }, [manifest,onAnchors]);
  return <div className="relative h-full w-full">
    {model && loaded !== manifest && <img alt={model.label} src={'/buddies/'+model.poster} className="absolute inset-0 h-full w-full object-contain" />}
    <canvas key={manifest} ref={canvas} aria-label={model?.label} data-model={loaded}
      data-gel-roam={model?.stageArea === 'source' || undefined}
      className="pointer-events-none absolute inset-0 h-full w-full" />
  </div>;
}
