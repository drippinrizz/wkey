import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseTemplate, newProjectDocument, resolveFieldValues, EMPTY_BRAND } from '@wkey/templates';
import { aiFillFields, applyFillVariant } from '@/lib/studio/doc-ops';
import { FillBody } from '@/server/studio/ai';
import { thumbnailFixture, streamScreenFixture } from './fixtures/studio-templates';

const CATALOG = resolve(__dirname, '../../../packages/templates/catalog-json');
const catalog = (id: string) => parseTemplate(JSON.parse(readFileSync(resolve(CATALOG, `${id}.json`), 'utf8')));

describe('AI thumbnail fill (client side)', () => {
  it('briefs a real catalog thumbnail: texts + brand colors, never identity fields, and passes the API schema', () => {
    const tpl = catalog('thumb-tactical-breach');
    const fields = aiFillFields(tpl);
    const keys = fields.map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(['title', 'callout', 'kicker', 'primary', 'accent', 'bg', 'ink']));
    expect(keys).not.toContain('handle'); // brand.handle stays the user's
    expect(keys).not.toContain('displayFont');
    expect(keys).not.toContain('photo');
    expect(FillBody.safeParse({ topic: 'first ranked game in two years', fields }).success).toBe(true);

    const noColors = aiFillFields(tpl, { colors: false }).map((f) => f.key);
    expect(noColors).toEqual(['title', 'callout', 'kicker']);
  });

  it('every catalog thumbnail produces a valid, non-empty brief', () => {
    const ids = readdirSync(CATALOG).filter((f) => f.startsWith('thumb-') && f.endsWith('.json')).map((f) => f.slice(0, -5));
    expect(ids.length).toBeGreaterThan(5);
    for (const id of ids) {
      const fields = aiFillFields(catalog(id));
      expect(fields.length, id).toBeGreaterThan(0);
      expect(FillBody.safeParse({ topic: 'a video', fields }).success, id).toBe(true);
    }
  });

  it('applying a design writes every value and overrides brand colors', () => {
    const tpl = parseTemplate(thumbnailFixture);
    const doc = newProjectDocument(tpl.id, tpl.version, 'main');
    const brand = { ...EMPTY_BRAND, colors: { ...EMPTY_BRAND.colors, primary: '#111111', background: '#222222' } };
    const next = applyFillVariant(tpl, doc, { title: 'ONE LIFE LEFT', subtitle: 'NO HIT RUN', accent: '#FF3B3B', bg: '#101820' });
    const v = resolveFieldValues(tpl, next, brand);
    expect(v).toMatchObject({ title: 'ONE LIFE LEFT', subtitle: 'NO HIT RUN', accent: '#FF3B3B', bg: '#101820' });
    expect(doc.fields).toEqual({}); // original untouched
  });

  it('applies selects first so option presets do not wipe generated text', () => {
    const tpl = parseTemplate(streamScreenFixture);
    const doc = newProjectDocument(tpl.id, tpl.version, tpl.artboards[0].id);
    // headline listed before the select on purpose: the select's presets would clear it if applied after
    const next = applyFillVariant(tpl, doc, { headline: 'SNACK BREAK', screen: 'brb' });
    const v = resolveFieldValues(tpl, next, null);
    expect(v.screen).toBe('brb');
    expect(v.headline).toBe('SNACK BREAK');
  });
});
