'use client';
import { useEffect, useMemo, useRef } from 'react';
import type { EffectLayer, ResolvedArtboard } from '@wkey/templates';
import type { EffectInstance } from './types';
import { createEffectInstance } from './registry';

/**
 * Keeps one live effect runtime per effect layer of an artboard and hands their frames to the
 * shared renderer. Call `renderEffects(time)` right before `renderArtboard` each draw and pass
 * the returned map as `RenderOptions.effectFrames`. Layers whose runtime is still loading, or
 * could not start (no WebGL), simply have no entry — the renderer draws their 2D fallback.
 */
export function useEffectFrames(artboard: ResolvedArtboard | null): (timeMs: number) => Map<string, CanvasImageSource> {
  const instances = useRef(new Map<string, EffectInstance>());
  const frames = useRef(new Map<string, CanvasImageSource>());

  const effectLayers = useMemo(
    () => (artboard?.layers.filter((l): l is EffectLayer => l.type === 'effect') ?? []),
    [artboard],
  );
  // instance identity: a layer needs a new runtime when its effect, config or box size changes
  const signature = useMemo(
    () => effectLayers.map((l) => `${l.id}\u0000${l.effect}\u0000${Math.round(l.width)}x${Math.round(l.height)}\u0000${JSON.stringify(l.config ?? {})}`).join('\n'),
    [effectLayers],
  );

  const layersRef = useRef(effectLayers);
  layersRef.current = effectLayers;

  useEffect(() => {
    let cancelled = false;
    const wanted = new Map(layersRef.current.map((l) => [l.id, l]));

    // the signature changed: rebuild every runtime
    for (const inst of instances.current.values()) inst.dispose();
    instances.current.clear();
    frames.current.clear();

    for (const [id, layer] of wanted) {
      void createEffectInstance(layer).then((inst) => {
        if (!inst) return;
        if (cancelled) {
          inst.dispose();
          return;
        }
        instances.current.set(id, inst);
        frames.current.set(id, inst.canvas);
      });
    }

    return () => {
      cancelled = true;
      for (const inst of instances.current.values()) inst.dispose();
      instances.current.clear();
      frames.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const renderRef = useRef((timeMs: number) => {
    for (const inst of instances.current.values()) inst.render(timeMs);
    return frames.current;
  });
  return renderRef.current;
}
