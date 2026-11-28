import { describe, it, expect, vi } from 'vitest';
import path from 'node:path';
import { parseTemplate, resolveArtboard } from '@wkey/templates';
import { registerNodeFonts, renderToBuffer } from '@wkey/renderer/node';

const FONTS_DIR = path.resolve(__dirname, '../../../apps/web/public/fonts');

const tpl = parseTemplate({
  schemaVersion: 1,
  id: 'effect-render-test',
  version: 1,
  kind: 'stream-screen',
  name: 'Effect render test',
  style: 'cozy',
  license: { tier: 'free' },
  artboards: [
    {
      id: 'main',
      label: 'Main',
      width: 640,
      height: 360,
      aspect: '16:9',
      background: '#201C18',
      layers: [
        { id: 'fx', type: 'effect', effect: 'paper-crumple', x: 40, y: 30, width: 560, height: 300, config: { intensity: 0.7, fps: 10, tint: '#E8E4D8', seed: 5 } },
        { id: 'label', type: 'text', text: 'HELLO', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 60, fill: '#3B342E', x: 40, y: 140, width: 560, height: 80, align: 'center' },
      ],
    },
  ],
});

describe('effect layer server fallback', () => {
  it('server-exports a document with an effect layer without crashing or warning', async () => {
    registerNodeFonts(FONTS_DIR);
    const warn = vi.spyOn(console, 'warn');
    const r = resolveArtboard(tpl, null, null);
    const out = await renderToBuffer(r, { format: 'png', scale: 1 });
    expect(out.width).toBe(640);
    expect(out.buffer.length).toBeGreaterThan(3000);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('fallback is deterministic per seed and changes with the seed', async () => {
    registerNodeFonts(FONTS_DIR);
    const at = async (seed: number) => {
      const t = parseTemplate({ ...tpl, id: `effect-seed-${seed}` });
      const r = resolveArtboard(t, null, null);
      const layer = r.layers[0];
      if (layer.type === 'effect') layer.config = { ...layer.config, seed };
      return (await renderToBuffer(r, { format: 'png', scale: 0.5 })).buffer;
    };
    const a1 = await at(5);
    const a2 = await at(5);
    const b = await at(6);
    expect(Buffer.compare(a1, a2)).toBe(0);
    expect(Buffer.compare(a1, b)).not.toBe(0);
  });

  it('actually paints the layer box (fallback is not a hole)', async () => {
    registerNodeFonts(FONTS_DIR);
    const bare = parseTemplate({
      ...tpl,
      id: 'effect-paint-test',
      artboards: [
        {
          id: 'main', label: 'Main', width: 200, height: 200, aspect: '1:1', transparent: true,
          layers: [{ id: 'fx', type: 'effect', effect: 'paper-crumple', x: 0, y: 0, width: 200, height: 200, config: { tint: '#E8E4D8' } }],
        },
      ],
    });
    const withFx = await renderToBuffer(resolveArtboard(bare, null, null), { format: 'png', scale: 1 });
    // a transparent artboard with only the effect layer should still produce real pixels
    expect(withFx.buffer.length).toBeGreaterThan(2000);
  });
});
