import { describe, it, expect } from 'vitest';
import { parseTemplate, resolveArtboard, safeParseTemplate, EffectName, Layer } from '@wkey/templates';

const base = {
  schemaVersion: 1,
  id: 'effect-test',
  version: 1,
  kind: 'stream-screen',
  name: 'Effect test',
  style: 'cozy',
  license: { tier: 'free' },
  fields: [
    { key: 'paperTint', label: 'Paper tint', type: 'color', default: '#E8E4D8' },
    { key: 'crumple', label: 'Crumple', type: 'number', default: 0.7 },
  ],
} as const;

const effectLayer = (extra: Record<string, unknown> = {}) => ({
  id: 'fx',
  type: 'effect',
  effect: 'paper-crumple',
  x: 0,
  y: 0,
  width: 1280,
  height: 720,
  config: { intensity: 0.6, fps: 10, tint: '#E8E4D8', seed: 3 },
  ...extra,
});

const tplWith = (layer: Record<string, unknown>) => ({
  ...base,
  artboards: [{ id: 'main', label: 'Main', width: 1280, height: 720, aspect: '16:9', layers: [layer] }],
});

describe('effect layer schema', () => {
  it('validates an effect layer with a registered name', () => {
    const t = parseTemplate(tplWith(effectLayer()));
    const l = t.artboards[0].layers[0];
    expect(l.type).toBe('effect');
    if (l.type === 'effect') {
      expect(l.effect).toBe('paper-crumple');
      expect(l.config).toEqual({ intensity: 0.6, fps: 10, tint: '#E8E4D8', seed: 3 });
    }
  });

  it('defaults config to {} and keeps LayerBase props', () => {
    const t = parseTemplate(tplWith(effectLayer({ config: undefined, opacity: 0.5, blend: 'multiply', locked: true })));
    const l = t.artboards[0].layers[0];
    if (l.type === 'effect') {
      expect(l.config).toEqual({});
      expect(l.opacity).toBe(0.5);
      expect(l.blend).toBe('multiply');
      expect(l.locked).toBe(true);
    }
  });

  it('rejects an unregistered effect name — the registry is the contract', () => {
    const r = safeParseTemplate(tplWith(effectLayer({ effect: 'arbitrary-js' })));
    expect(r.success).toBe(false);
    expect(Layer.safeParse(effectLayer({ effect: 'melt' })).success).toBe(false);
    expect(EffectName.options).toContain('paper-crumple');
  });

  it('resolves {ref} values inside effect config', () => {
    const t = parseTemplate(tplWith(effectLayer({ config: { tint: { ref: 'paperTint' }, intensity: { ref: 'crumple' } } })));
    const r = resolveArtboard(t, null, null);
    const l = r.layers[0];
    expect(l.type).toBe('effect');
    if (l.type === 'effect') {
      expect(l.config.tint).toBe('#E8E4D8');
      expect(l.config.intensity).toBe(0.7);
    }
  });
});
