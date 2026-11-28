import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { checkTemplateSemantics, parseJsonWithLocation, validateTemplateDefinition } from '@/server/admin/validation';
import { decideTemplateSave, getAdminTemplate, saveTemplate, setTemplateStatus, discardPendingDraft } from '@/server/admin/templates';
import { locateJsonPath } from '@/components/admin/json-locate';
import { schemaOrdered } from '@/components/admin/template-starter';
import { parseTemplate } from '@wkey/templates';
import { cleanup, makeUser, tag, tplDef } from './admin-helpers';

const templates: string[] = [];
const users: string[] = [];
afterAll(async () => {
  await cleanup({ templates, users });
  await sql.end();
});

describe('template validation', () => {
  it('reports zod errors with readable paths', () => {
    const def = tplDef('admin-tpl-x') as { artboards: { layers: Record<string, unknown>[] }[] };
    def.artboards[0].layers[0].fontSize = 1;
    const v = validateTemplateDefinition(def);
    expect(v.ok).toBe(false);
    expect(v.issues.some((i) => i.path === 'artboards[0].layers[0].fontSize')).toBe(true);
  });

  it('semantic checks: refs, {{interpolation}}, fonts, visibleWhen, ids, select presets', () => {
    const def = tplDef('admin-tpl-y', {
      fields: [
        { key: 'headline', label: 'H', type: 'text' },
        { key: 'mode', label: 'Mode', type: 'select', default: 'zzz', options: [{ value: 'a', label: 'A' }], optionPresets: { a: { nope: 1 } } },
      ],
      artboards: [
        {
          id: 'yt', label: 'YT', width: 100, height: 100, aspect: '1:1',
          layers: [
            { id: 'h', type: 'text', text: '{{missing}}', fontFamily: 'Comic Sans', fontSize: 10, fill: { ref: 'ghost' }, x: 0, y: 0, width: 10, height: 10, visibleWhen: '!nothere' },
            { id: 'h', type: 'shape', shape: 'rect', x: 0, y: 0, width: 1, height: 1 },
          ],
        },
      ],
      fonts: ['Comic Sans'],
    });
    const issues = checkTemplateSemantics(parseTemplate(def));
    const msgs = issues.filter((i) => i.level === 'error').map((i) => `${i.path}: ${i.message}`);
    expect(msgs.some((m) => m.includes('ref "ghost"'))).toBe(true);
    expect(msgs.some((m) => m.includes('{{missing}}'))).toBe(true);
    expect(msgs.some((m) => m.includes('"Comic Sans" is not in the font registry'))).toBe(true);
    expect(msgs.some((m) => m.includes('visibleWhen key "nothere"'))).toBe(true);
    expect(msgs.some((m) => m.includes('duplicate layer id'))).toBe(true);
    expect(msgs.some((m) => m.includes('default "zzz"'))).toBe(true);
    expect(msgs.some((m) => m.includes('unknown field "nope"'))).toBe(true);
    expect(validateTemplateDefinition(tplDef('admin-tpl-ok')).ok).toBe(true);
  });

  it('locates JSON syntax errors and paths to lines', () => {
    const bad = parseJsonWithLocation('{\n  "a": 1,\n  "b": }\n');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.line).toBe(3);
    const text = JSON.stringify(tplDef('admin-tpl-z'), null, 2);
    const line = locateJsonPath(text, 'artboards[0].layers[0].fontSize')!;
    expect(text.split('\n')[line - 1]).toContain('"fontSize"');
  });

  it('re-orders stored jsonb into schema order without adding defaults', () => {
    const def = tplDef('admin-tpl-order');
    const scrambled = Object.fromEntries(Object.entries(def).reverse());
    const out = schemaOrdered(scrambled, parseTemplate(scrambled)) as Record<string, unknown>;
    expect(Object.keys(out).slice(0, 3)).toEqual(['schemaVersion', 'id', 'version']);
    expect('brandAware' in out).toBe(false);
  });
});

describe('template versioning rules', () => {
  const cur = (o: Partial<{ version: number; status: string; publishedAt: Date | null; definition: unknown }> = {}) => ({ version: 2, status: 'published', publishedAt: new Date(), definition: { a: 1 }, ...o });

  it('decideTemplateSave', () => {
    expect(decideTemplateSave({ version: 1, definition: {} }, null, 'publish')).toEqual({ kind: 'upsert', status: 'published' });
    expect(decideTemplateSave({ version: 2, definition: { a: 2 } }, cur(), 'publish')).toMatchObject({ kind: 'reject', code: 'version_bump_required' });
    expect(decideTemplateSave({ version: 2, definition: { a: 1 } }, cur(), 'publish')).toEqual({ kind: 'upsert', status: 'published' });
    expect(decideTemplateSave({ version: 3, definition: { a: 2 } }, cur(), 'publish')).toEqual({ kind: 'upsert', status: 'published' });
    expect(decideTemplateSave({ version: 1, definition: { a: 1 } }, cur(), 'publish')).toMatchObject({ kind: 'reject', code: 'version_conflict' });
    expect(decideTemplateSave({ version: 3, definition: { a: 2 } }, cur(), 'draft')).toEqual({ kind: 'pending' });
    expect(decideTemplateSave({ version: 2, definition: { a: 2 } }, cur(), 'draft')).toMatchObject({ kind: 'reject', code: 'version_bump_required' });
    // never published: anything goes
    expect(decideTemplateSave({ version: 1, definition: { a: 9 } }, cur({ status: 'draft', publishedAt: null }), 'publish')).toEqual({ kind: 'upsert', status: 'published' });
    expect(decideTemplateSave({ version: 2, definition: { a: 9 } }, cur({ status: 'draft', publishedAt: null }), 'draft')).toEqual({ kind: 'upsert', status: 'draft' });
  });

  it('end to end: draft → publish v1 → pending v2 draft keeps v1 live → publish v2 keeps v1 history', async () => {
    const admin = await makeUser();
    users.push(admin.id);
    const id = `admin-tpl-${tag()}`;
    templates.push(id);

    await expect(saveTemplate({ ...tplDef(id), fonts: ['Nope Font'] }, { action: 'draft', adminId: admin.id })).rejects.toMatchObject({ status: 400, code: 'invalid_template' });

    let r = await saveTemplate(tplDef(id), { action: 'draft', adminId: admin.id, createOnly: true });
    expect(r).toMatchObject({ status: 'draft', created: true, pending: false });
    await expect(saveTemplate(tplDef(id), { action: 'draft', adminId: admin.id, createOnly: true })).rejects.toMatchObject({ status: 409, code: 'id_taken' });

    r = await saveTemplate(tplDef(id), { action: 'publish', adminId: admin.id });
    expect(r.status).toBe('published');

    const changed = tplDef(id, { name: 'Changed name' });
    await expect(saveTemplate(changed, { action: 'publish', adminId: admin.id })).rejects.toMatchObject({ status: 409, code: 'version_bump_required' });
    await expect(saveTemplate(changed, { action: 'publish', adminId: admin.id, expectedId: 'other-id' })).rejects.toMatchObject({ code: 'id_mismatch' });

    r = await saveTemplate({ ...changed, version: 2 }, { action: 'draft', adminId: admin.id });
    expect(r).toMatchObject({ pending: true, version: 2 });
    let t = (await getAdminTemplate(id))!;
    expect(t.version).toBe(1);
    expect(t.status).toBe('published');
    expect(t.editorVersion).toBe(2);
    expect((t.currentDefinition as { name: string }).name).toBe('Admin test template');

    r = await saveTemplate({ ...changed, version: 2 }, { action: 'publish', adminId: admin.id });
    t = (await getAdminTemplate(id))!;
    expect(t.version).toBe(2);
    expect(t.versions.map((v) => [v.version, v.state])).toEqual([[2, 'live'], [1, 'history']]);
    const [v1] = await sql<{ definition: { name: string } }[]>`select definition from template_versions where template_id = ${id} and version = 1`;
    expect(v1.definition.name).toBe('Admin test template');

    // archive / restore keeps definition; discard pending is a no-op now
    expect((await setTemplateStatus(id, 'archived')).status).toBe('archived');
    expect((await setTemplateStatus(id, 'published')).status).toBe('published');
    expect(await discardPendingDraft(id)).toBe(0);
  });
});
