import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { parseTemplate, resolveArtboard, EMPTY_BRAND, BrandProfileSchema, newProjectDocument } from '@wkey/templates';
import { registerNodeFonts, renderToBuffer } from '@wkey/renderer/node';
import { hitTest } from '@wkey/renderer';

const FONTS_DIR = path.resolve(__dirname, '../../../apps/web/public/fonts');

const tpl = parseTemplate({
  schemaVersion: 1,
  id: 'test-basic',
  version: 1,
  kind: 'thumbnail',
  name: 'Test',
  style: 'tactical',
  license: { tier: 'free' },
  fields: [
    { key: 'title', label: 'Title', type: 'text', default: 'DEFAULT TITLE' },
    { key: 'handle', label: 'Handle', type: 'text', bind: 'brand.handle', default: 'yourname' },
    { key: 'primary', label: 'Primary', type: 'color', bind: 'brand.colors.primary', default: '#00FF00' },
    { key: 'screen', label: 'Screen', type: 'select', default: 'starting', options: [{ value: 'starting', label: 'S' }, { value: 'brb', label: 'B' }], optionPresets: { brb: { title: 'BE RIGHT BACK' } } },
  ],
  artboards: [
    {
      id: 'main', label: '16:9', width: 1280, height: 720, aspect: '16:9',
      background: { type: 'linear', angle: 90, stops: [{ offset: 0, color: '#111111' }, { offset: 1, color: { ref: 'primary' } }] },
      layers: [
        { id: 'grid', type: 'pattern', pattern: 'grid', color: '#ffffff22', x: 0, y: 0, width: 1280, height: 720, locked: true },
        { id: 'noise', type: 'pattern', pattern: 'noise', color: '#ffffff', x: 0, y: 0, width: 1280, height: 720, opacity: 0.1, locked: true },
        { id: 'photo', type: 'image', src: '', x: 700, y: 100, width: 500, height: 500, mask: 'circle' },
        { id: 'title', type: 'text', text: '{{title}}', fontFamily: 'Anton', fontSize: 200, fill: { ref: 'primary' }, x: 60, y: 80, width: 700, height: 400, stroke: { color: '#000', width: 6 }, shadow: { color: '#000000aa', blur: 20, y: 8 } },
        { id: 'h', type: 'text', text: '@{{handle}}', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 36, fill: '#ffffff', x: 60, y: 620, width: 600, height: 50 },
        { id: 'v', type: 'vector', path: 'M0 0 L100 0 L100 100 Z', viewBox: [0, 0, 100, 100], fill: '#ff0000', x: 1180, y: 0, width: 100, height: 100 },
        { id: 'cd', type: 'widget', widget: 'countdown', fontFamily: 'Anton', fontSize: 60, fill: '#fff', x: 60, y: 520, width: 300, height: 80, config: { target: '2030-01-01T00:00:00Z' } },
      ],
    },
  ],
});

describe('resolve + render', () => {
  it('applies precedence user > preset > brand > default', () => {
    const brand = BrandProfileSchema.parse({ handle: 'nightowl', colors: { primary: '#FF00AA' } });
    let r = resolveArtboard(tpl, null, brand);
    expect(r.values.handle).toBe('nightowl');
    expect(r.values.primary).toBe('#FF00AA');
    expect(r.values.title).toBe('DEFAULT TITLE');
    const doc = newProjectDocument(tpl.id, 1, 'main', { screen: 'brb' });
    r = resolveArtboard(tpl, doc, brand);
    expect(r.values.title).toBe('BE RIGHT BACK');
    const doc2 = { ...doc, fields: { ...doc.fields, title: 'MINE', handle: 'other' } };
    r = resolveArtboard(tpl, doc2, brand);
    expect(r.values.title).toBe('MINE');
    expect((r.layers.find((l) => l.id === 'h') as { text: string }).text).toBe('@other');
    r = resolveArtboard(tpl, { ...doc, brandSync: false }, brand);
    expect(r.values.handle).toBe('yourname');
  });

  it('ignores overrides on locked layers and keeps user layers', () => {
    const doc = newProjectDocument(tpl.id, 1, 'main');
    doc.artboards.main = { overrides: { grid: { x: 500 }, title: { x: 10, locked: false } }, added: [{ id: 'u_1', type: 'shape', shape: 'rect', x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 1, blend: 'normal', visible: true, locked: false, radius: 0, chamfer: 0 } as never], removed: ['grid'] };
    const r = resolveArtboard(tpl, doc, EMPTY_BRAND);
    expect(r.layers.find((l) => l.id === 'grid')!.x).toBe(0);
    expect(r.layers.find((l) => l.id === 'title')!.x).toBe(10);
    expect(r.layers.at(-1)!.id).toBe('u_1');
  });

  it('renders png/jpg/webp on the server', async () => {
    registerNodeFonts(FONTS_DIR);
    const r = resolveArtboard(tpl, null, EMPTY_BRAND);
    for (const format of ['png', 'jpg', 'webp'] as const) {
      const out = await renderToBuffer(r, { format, scale: 1, watermark: true, now: Date.parse('2029-12-31T23:00:00Z') });
      expect(out.width).toBe(1280);
      expect(out.buffer.length).toBeGreaterThan(5000);
    }
    const big = await renderToBuffer(r, { scale: 4, maxPixels: 1280 * 720 * 2 });
    expect(big.width * big.height).toBeLessThanOrEqual(1280 * 720 * 2 + 5000);
  });

  it('hit tests rotated layers', () => {
    const layers = [{ id: 'a', type: 'shape', shape: 'rect', x: 0, y: 0, width: 100, height: 20, rotation: 90, visible: true } as never];
    expect(hitTest(layers, { x: 50, y: 50 })?.id).toBe('a');
    expect(hitTest(layers, { x: 5, y: 10 })).toBeNull();
  });
});

describe('render cost bounds (security review #1)', () => {
  it('rejects absurd layer geometry in the schema', () => {
    const bad = { schemaVersion: 1, id: 'bound-test', version: 1, kind: 'thumbnail', name: 'b', style: 'tactical', license: { tier: 'free' },
      artboards: [{ id: 'm', label: 'm', width: 100, height: 100, aspect: '1:1', layers: [{ id: 'p', type: 'pattern', pattern: 'dots', color: '#fff', x: 0, y: 0, width: 1e308, height: 10 }] }] };
    expect(() => parseTemplate(bad)).toThrow();
  });
  it('caps pattern primitives so a 1px-spaced pattern on a huge box renders fast', async () => {
    registerNodeFonts(FONTS_DIR);
    const t = parseTemplate({ schemaVersion: 1, id: 'bound-test2', version: 1, kind: 'thumbnail', name: 'b', style: 'tactical', license: { tier: 'free' },
      artboards: [{ id: 'm', label: 'm', width: 1280, height: 720, aspect: '16:9', layers: [{ id: 'p', type: 'pattern', pattern: 'dots', color: '#fff', spacing: 1, size: 0.25, x: 0, y: 0, width: 32768, height: 32768 }] }] });
    const started = Date.now();
    await renderToBuffer(resolveArtboard(t, null, EMPTY_BRAND), { scale: 1 });
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

/* depth / texture / light effects (glow, bevel, inner shadow, grain, vignette) */
const effectsTpl = (withEffects: boolean) =>
  parseTemplate({
    schemaVersion: 1, id: 'fx-test', version: 1, kind: 'thumbnail', name: 'FX', style: 'cyberpunk', license: { tier: 'free' },
    fields: [{ key: 'primary', label: 'Primary', type: 'color', bind: 'brand.colors.primary', default: '#FF2E88' }],
    artboards: [{
      id: 'main', label: 'm', width: 1280, height: 720, aspect: '16:9', background: '#0A0614',
      ...(withEffects ? { vignette: { color: '#000', intensity: 0.4, size: 0.4 }, texture: { type: 'grain', intensity: 0.4, opacity: 0.5 } } : {}),
      layers: [
        { id: 'plate', type: 'shape', shape: 'rect', x: 80, y: 120, width: 420, height: 300, radius: 28, fill: '#1b2440', locked: true,
          ...(withEffects ? { shadow: { color: '#000000aa', blur: 40, y: 20 }, bevel: { intensity: 0.5 }, innerShadow: { color: '#00000066', blur: 10, y: 3 } } : {}) },
        { id: 'pill', type: 'shape', shape: 'rect', x: 120, y: 160, width: 340, height: 70, radius: 35, fill: { ref: 'primary' }, locked: true,
          ...(withEffects ? { glow: { color: { ref: 'primary' }, blur: 30, spread: 1 } } : {}) },
        { id: 'tex', type: 'shape', shape: 'ellipse', x: 560, y: 120, width: 300, height: 300, fill: '#2a2140', locked: true,
          ...(withEffects ? { texture: { type: 'speckle', color: '#c6ff3d', intensity: 0.7, scale: 2, blend: 'screen' }, glow: { color: '#c6ff3d', blur: 20, inset: true } } : {}) },
        { id: 'frame', type: 'vector', path: 'M0 0H600V340H0Z M8 8V332H592V8Z', viewBox: [0, 0, 600, 340], fillRule: 'evenodd', x: 620, y: 360, width: 600, height: 340, fill: '#19e6ff', locked: true,
          ...(withEffects ? { glow: { color: '#19e6ff', blur: 22, spread: 1 } } : {}) },
      ],
    }],
  });

describe('depth / texture / light effects', () => {
  it('renders every new effect server-side without warnings', async () => {
    registerNodeFonts(FONTS_DIR);
    const warns: unknown[] = [];
    const orig = console.warn;
    console.warn = (...a: unknown[]) => warns.push(a);
    try {
      const r = resolveArtboard(effectsTpl(true), null, EMPTY_BRAND);
      for (const scale of [0.25, 1, 2]) {
        const out = await renderToBuffer(r, { scale, format: 'png' });
        expect(out.buffer.length).toBeGreaterThan(1000);
      }
    } finally {
      console.warn = orig;
    }
    expect(warns).toEqual([]);
  });

  it('is deterministic so preview == export (seeded grain, identical bytes on repeat)', async () => {
    registerNodeFonts(FONTS_DIR);
    const r = resolveArtboard(effectsTpl(true), null, EMPTY_BRAND);
    const a = await renderToBuffer(r, { scale: 1, format: 'png' });
    const b = await renderToBuffer(r, { scale: 1, format: 'png' });
    expect(Buffer.compare(a.buffer, b.buffer)).toBe(0);
  });

  it('effects actually change the output (and resolve {ref} colours in effects)', async () => {
    registerNodeFonts(FONTS_DIR);
    const plain = await renderToBuffer(resolveArtboard(effectsTpl(false), null, EMPTY_BRAND), { scale: 1, format: 'png' });
    const fx = await renderToBuffer(resolveArtboard(effectsTpl(true), null, EMPTY_BRAND), { scale: 1, format: 'png' });
    expect(Buffer.compare(plain.buffer, fx.buffer)).not.toBe(0);
    // a {ref} colour inside a glow resolves to the brand value (no crash, output differs by brand)
    const brand = BrandProfileSchema.parse({ colors: { primary: '#00FF88' } });
    const branded = await renderToBuffer(resolveArtboard(effectsTpl(true), null, brand), { scale: 1, format: 'png' });
    expect(Buffer.compare(fx.buffer, branded.buffer)).not.toBe(0);
  });

  it('keeps a single depth render fast and bounded on the server (every catalog effect at once)', async () => {
    registerNodeFonts(FONTS_DIR);
    const { CATALOG } = await import('@wkey/templates/catalog');
    const heavy = ['screens-cyberpunk-uplink', 'screens-cozy-hearth', 'deck-tactical-brief', 'thumb-cyberpunk-overclock'];
    for (const id of heavy) {
      const t = CATALOG.templates.find((x) => x.id === id)!;
      const r = resolveArtboard(t, null, EMPTY_BRAND);
      await renderToBuffer(r, { scale: 1, format: 'png' }); // warm fonts/tiles
      const started = Date.now();
      await renderToBuffer(r, { scale: 1, format: 'png' });
      expect(Date.now() - started, `${id} @1x`).toBeLessThan(1000);
    }
    // an absurd glow blur and a huge texture'd surface must still finish promptly (caps engage)
    const extreme = parseTemplate({
      schemaVersion: 1, id: 'fx-extreme', version: 1, kind: 'thumbnail', name: 'X', style: 'cyberpunk', license: { tier: 'free' }, fields: [],
      artboards: [{ id: 'm', label: 'm', width: 1280, height: 720, aspect: '16:9', background: '#000',
        vignette: { intensity: 1 }, texture: { type: 'grain', intensity: 1 },
        layers: [{ id: 'p', type: 'shape', shape: 'rect', x: 0, y: 0, width: 1280, height: 720, fill: '#123', locked: true,
          glow: { color: '#fff', blur: 200, spread: 3 }, innerShadow: { color: '#000', blur: 200 }, bevel: { intensity: 1 }, texture: { type: 'speckle', color: '#fff' } }] }],
    });
    const s2 = Date.now();
    await renderToBuffer(resolveArtboard(extreme, null, EMPTY_BRAND), { scale: 2, format: 'png' });
    expect(Date.now() - s2).toBeLessThan(5000);
  }, 60_000);

  it('skips artboard vignette / grain on transparent artboards (clean alpha for OBS)', async () => {
    registerNodeFonts(FONTS_DIR);
    const base = {
      schemaVersion: 1 as const, id: 'fx-transparent', version: 1, kind: 'overlay' as const, name: 'FX', style: 'cyberpunk' as const, license: { tier: 'free' as const },
      fields: [], artboards: [{
        id: 'main', label: 'm', width: 1920, height: 1080, aspect: '16:9', transparent: true,
        vignette: { color: '#000', intensity: 0.6, size: 0.3 }, texture: { type: 'grain' as const, intensity: 0.6 },
        layers: [{ id: 'f', type: 'vector' as const, path: 'M0 0H200V200H0Z', viewBox: [0, 0, 200, 200] as [number, number, number, number], fill: '#19e6ff', x: 40, y: 40, width: 200, height: 200, locked: true }],
      }],
    };
    // same artboard with the artboard-level effects removed must produce the identical transparent render
    const withFx = parseTemplate(base);
    const withoutFx = parseTemplate({ ...base, id: 'fx-transparent2', artboards: [{ ...base.artboards[0], vignette: undefined, texture: undefined }] });
    const a = await renderToBuffer(resolveArtboard(withFx, null, EMPTY_BRAND), { scale: 0.5, format: 'png' });
    const b = await renderToBuffer(resolveArtboard(withoutFx, null, EMPTY_BRAND), { scale: 0.5, format: 'png' });
    expect(Buffer.compare(a.buffer, b.buffer)).toBe(0);
  });
});
