import { describe, it, expect } from 'vitest';
import { parseTemplate, newProjectDocument, resolveArtboard, EMPTY_BRAND, ProjectDocument, type Layer } from '@wkey/templates';
import {
  addLayer,
  deleteLayer,
  duplicateLayer,
  editedLayers,
  moveLayerBy,
  patchLayer,
  reorderLayer,
  resetField,
  resetLayerProps,
  rotateLayerTo,
  setFieldValue,
  setLayerBox,
  setLayerVisible,
  screenField,
  screenForceFields,
  boundTextField,
} from '@/lib/studio/doc-ops';
import { createHistory, pushHistory, undoHistory, redoHistory, sealHistory, HISTORY_CAP } from '@/lib/studio/history';
import { toolKeyForKind, toolModeForKind } from '@/lib/studio/tools';
import { thumbnailFixture, streamScreenFixture } from './fixtures/studio-templates';

const tpl = parseTemplate(thumbnailFixture);
const screen = parseTemplate(streamScreenFixture);
const AB = 'main';
const fresh = () => newProjectDocument(tpl.id, tpl.version, AB);
const layer = (doc: ProjectDocument, id: string) => editedLayers(tpl, doc, AB).find((l) => l.id === id)!;
const userRect = (id = 'u_rect'): Layer => ({ id, type: 'shape', shape: 'rect', x: 10, y: 10, width: 100, height: 50, rotation: 0, opacity: 1, blend: 'normal', visible: true, locked: false, radius: 0, chamfer: 0, fill: '#FF0000' }) as Layer;

describe('document mutation helpers', () => {
  it('moves / resizes / rotates editable layers and never mutates the input', () => {
    const d0 = fresh();
    const d1 = moveLayerBy(tpl, d0, AB, 'title', 10, -5);
    expect(layer(d1, 'title').x).toBe(66);
    expect(layer(d1, 'title').y).toBe(85);
    expect(d0.artboards.main).toBeUndefined();
    const d2 = setLayerBox(tpl, d1, AB, 'title', { width: 500, height: 0 });
    expect(layer(d2, 'title').width).toBe(500);
    expect(layer(d2, 'title').height).toBe(1); // min size
    const d3 = rotateLayerTo(tpl, d2, AB, 'title', 370);
    expect(layer(d3, 'title').rotation).toBe(10);
  });

  it('ignores edits to locked layers and to props the grants do not allow', () => {
    const d0 = fresh();
    expect(moveLayerBy(tpl, d0, AB, 'handle', 50, 50)).toBe(d0); // locked
    expect(patchLayer(tpl, d0, AB, 'grid', { color: '#ff0000' })).toBe(d0);
    // title grants transform/content/style but not visibility; locked/editable can never be patched
    const d1 = patchLayer(tpl, d0, AB, 'title', { visible: false, locked: true, editable: ['delete'], fill: '#123456' });
    expect(d1.artboards.main.overrides.title).toEqual({ fill: '#123456' });
    expect(setLayerVisible(tpl, d0, AB, 'title', false)).toBe(d0);
    // a crafted document that overrides a locked layer is filtered at resolve time too
    const crafted = { ...d0, artboards: { main: { overrides: { grid: { x: 999 }, handle: { text: 'pwned' } }, added: [], removed: ['handle'] } } };
    const r = resolveArtboard(tpl, crafted, EMPTY_BRAND);
    expect(r.layers.find((l) => l.id === 'grid')!.x).toBe(0);
    expect((r.layers.find((l) => l.id === 'handle') as { text: string }).text).toBe('@yourname  ·  EP 12');
  });

  it('deletes only when allowed; resets overrides', () => {
    const d0 = fresh();
    expect(deleteLayer(tpl, d0, AB, 'photo', )).toBe(d0); // editable lacks 'delete'
    const d1 = deleteLayer(tpl, d0, AB, 'subtitle');
    expect(d1.artboards.main.removed).toContain('subtitle');
    expect(editedLayers(tpl, d1, AB).some((l) => l.id === 'subtitle')).toBe(false);
    const d2 = patchLayer(tpl, d0, AB, 'title', { fill: '#000000', x: 3 });
    const d3 = resetLayerProps(d2, AB, 'title', ['fill']);
    expect(d3.artboards.main.overrides.title).toEqual({ x: 3 });
    expect(resetLayerProps(d3, AB, 'title', ['x']).artboards.main.overrides.title).toBeUndefined();
  });

  it('adds, duplicates, reorders and deletes user layers', () => {
    let d = addLayer(fresh(), AB, userRect());
    expect(() => addLayer(d, AB, { ...userRect(), id: 'evil' } as Layer)).toThrow();
    expect(editedLayers(tpl, d, AB).at(-1)!.id).toBe('u_rect');
    d = patchLayer(tpl, d, AB, 'u_rect', { fill: '#00FF00', locked: true });
    expect((layer(d, 'u_rect') as { fill: string }).fill).toBe('#00FF00');
    expect(layer(d, 'u_rect').locked).toBe(false);
    d = duplicateLayer(tpl, d, AB, 'u_rect', 'u_copy');
    const ids = editedLayers(tpl, d, AB).map((l) => l.id);
    expect(ids.indexOf('u_copy')).toBe(ids.indexOf('u_rect') + 1);
    expect(layer(d, 'u_copy').x).toBe(34);
    expect(duplicateLayer(tpl, d, AB, 'title')).toBe(d); // template layers aren't duplicated

    d = reorderLayer(tpl, d, AB, 'u_copy', 'bottom');
    expect(editedLayers(tpl, d, AB)[0].id).toBe('u_copy');
    d = reorderLayer(tpl, d, AB, 'u_copy', 'up');
    expect(editedLayers(tpl, d, AB)[1].id).toBe('u_copy');
    d = reorderLayer(tpl, d, AB, 'title', 'top');
    expect(editedLayers(tpl, d, AB).at(-1)!.id).toBe('title');
    expect(reorderLayer(tpl, d, AB, 'grid', 'top')).toBe(d); // locked layers stay put

    d = deleteLayer(tpl, d, AB, 'u_copy');
    expect(editedLayers(tpl, d, AB).some((l) => l.id === 'u_copy')).toBe(false);
    expect(d.artboards.main.order).not.toContain('u_copy');
    expect(ProjectDocument.safeParse(d).success).toBe(true);
  });

  it('select presets: switching screen clears preset-controlled user values', () => {
    let d = newProjectDocument(screen.id, 1, 'main', { headline: 'MY OWN' });
    d = setFieldValue(screen, d, 'screen', 'brb');
    expect(d.fields.headline).toBeUndefined();
    expect(resolveArtboard(screen, d, null).values.headline).toBe('BE RIGHT BACK');
    expect(setFieldValue(screen, d, 'nope', 1)).toBe(d);
    // a value typed while on BRB is cleared when switching away (previous option's preset keys)
    d = setFieldValue(screen, d, 'headline', 'BACK IN 5');
    d = setFieldValue(screen, d, 'screen', 'starting');
    expect(d.fields.headline).toBeUndefined();
    expect(resolveArtboard(screen, d, null).values.headline).toBe('STARTING SOON');
    d = setFieldValue(screen, d, 'headline', 'X');
    expect(resetField(d, 'headline').fields.headline).toBeUndefined();
    const f = screenField(screen)!;
    expect(f.key).toBe('screen');
    const r = resolveArtboard(screen, { ...d, fields: { headline: 'X' } }, null, { forceFields: screenForceFields(f, 'offline') });
    expect(r.values.headline).toBe('OFFLINE');
    expect(r.layers.some((l) => l.id === 'countdown')).toBe(false); // visibleWhen showCountdown=false
  });

  it('detects text layers bound to a single field', () => {
    expect(boundTextField(tpl.artboards[0].layers.find((l) => l.id === 'title')!)).toBe('title');
    expect(boundTextField(tpl.artboards[0].layers.find((l) => l.id === 'handle')!)).toBeNull();
  });

  it('maps kinds to tools', () => {
    expect(toolKeyForKind('stream-screen')).toBe('stream-screens');
    expect(toolKeyForKind('webcam-frame')).toBe('overlay');
    expect(toolModeForKind('panel')).toBe('social');
  });
});

describe('undo history', () => {
  it('coalesces a continuous drag into one step and seals on release', () => {
    let h = createHistory(0);
    h = pushHistory(h, 1, { coalesce: 'drag:1', now: 1000 });
    h = pushHistory(h, 2, { coalesce: 'drag:1', now: 1016 });
    h = pushHistory(h, 3, { coalesce: 'drag:1', now: 1032 });
    expect(h.past).toEqual([0]);
    expect(h.present).toBe(3);
    h = sealHistory(h);
    h = pushHistory(h, 4, { coalesce: 'drag:1', now: 1040 });
    expect(h.past).toEqual([0, 3]);
    h = undoHistory(h);
    expect(h.present).toBe(3);
    h = undoHistory(h);
    expect(h.present).toBe(0);
    h = redoHistory(h);
    expect(h.present).toBe(3);
    h = pushHistory(h, 9);
    expect(h.future).toEqual([]);
  });

  it('does not coalesce across keys or outside the window, and caps history', () => {
    let h = createHistory(0);
    h = pushHistory(h, 1, { coalesce: 'nudge:a', now: 0 });
    h = pushHistory(h, 2, { coalesce: 'nudge:a', now: 5000 });
    h = pushHistory(h, 3, { coalesce: 'nudge:b', now: 5100 });
    expect(h.past).toEqual([0, 1, 2]);
    for (let i = 10; i < 300; i++) h = pushHistory(h, i);
    expect(h.past.length).toBe(HISTORY_CAP);
  });
});
