'use client';
import { useEffect, useRef, useState } from 'react';
import { modelFor } from '@/lib/buddy/schema';
import type { PerformanceState } from '@/lib/buddy/player';
import { BuddyRig } from './rig';
import type { BuddyConfig } from '@/lib/buddy/schema';

export function ModelRig({ look, state }: { look: BuddyConfig['look']; state: PerformanceState }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(state);
  latest.current = state;
  const manifest = modelFor(look.body)?.manifest;
  const [loaded, setLoaded] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    const el = canvas.current;
    if (el && manifest) {
      void import('@/lib/buddy/player').then(async ({ mountPlayer }) => {
        if (controller.signal.aborted) return;
        await mountPlayer(el, '/buddies/'+manifest, () => latest.current, controller.signal);
        if (!controller.signal.aborted) setLoaded(manifest);
      }).catch((err) => {
        if (!controller.signal.aborted) { console.error('Buddy renderer',err); setLoaded(undefined); }
      });
    }
    return () => controller.abort();
  }, [manifest]);
  return <div className="relative h-full w-full">
    {loaded !== manifest && <BuddyRig look={look} mood={state.mood} talking={state.talking} energy={state.energy} />}
    <canvas key={manifest} ref={canvas} aria-label={modelFor(look.body)?.label} data-model={loaded}
      className="pointer-events-none absolute inset-0 h-full w-full" />
  </div>;
}
