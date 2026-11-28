import type { EffectLayer, EffectName } from '@wkey/templates';
import type { EffectInstance, EffectModule } from './types';

/**
 * The curated effect registry: every effect a template document may name, each a first-party
 * module loaded on demand (three.js and friends stay out of the main bundle until a document
 * actually uses an effect). Adding an effect means adding a module here AND a 2D fallback in
 * packages/renderer/src/effects.ts — never executing anything from the document itself.
 */
const LOADERS: Record<EffectName, () => Promise<EffectModule>> = {
  'paper-crumple': () => import('./paper-crumple').then((m) => m.default),
};

const modules = new Map<EffectName, Promise<EffectModule | null>>();

function loadEffectModule(name: EffectName): Promise<EffectModule | null> {
  let p = modules.get(name);
  if (!p) {
    const loader = LOADERS[name];
    p = loader ? loader().catch(() => null) : Promise.resolve(null);
    modules.set(name, p);
  }
  return p;
}

/** Create a live instance for an effect layer, or null (unknown effect / WebGL unavailable) → fallback. */
export async function createEffectInstance(layer: EffectLayer): Promise<EffectInstance | null> {
  const mod = await loadEffectModule(layer.effect);
  if (!mod) return null;
  try {
    return mod.create(layer);
  } catch {
    return null;
  }
}
