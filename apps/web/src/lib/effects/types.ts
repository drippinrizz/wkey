import type { EffectLayer } from '@wkey/templates';

/**
 * Browser runtime for curated effect layers.
 *
 * Effects are first-party modules registered in `registry.ts` — a template document only
 * names one (`effect: 'paper-crumple'`) and passes `config`; it can never carry code.
 * Each instance owns an offscreen canvas that the shared 2D renderer composites into the
 * layer box (`RenderOptions.effectFrames`), so layer transform, opacity, blend and ordering
 * all keep working. Server exports and non-WebGL browsers never create instances and get
 * the effect's static 2D fallback from @wkey/renderer instead.
 */
export interface EffectInstance {
  /** the frame source handed to the renderer each draw */
  readonly canvas: HTMLCanvasElement;
  /** advance to `timeMs` on the animation clock and re-render if the effect's stepped frame changed */
  render(timeMs: number): void;
  dispose(): void;
}

export interface EffectModule {
  /** returns null when the effect cannot run here (e.g. WebGL unavailable) → fallback is drawn */
  create(layer: EffectLayer): EffectInstance | null;
}
