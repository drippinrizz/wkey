import 'server-only';
import { parseTemplate, type Template } from '@wkey/templates';
import { sql } from './db';
import type { TemplateRow } from './types';

/**
 * Template loading. Definitions are validated on write (admin/seed) and re-validated on read.
 * Older versions are served from template_versions so pinned projects keep rendering.
 */
const memo = new Map<string, Template>();

export async function getTemplate(id: string, version?: number): Promise<Template | null> {
  const key = `${id}@${version ?? 'latest'}`;
  if (version && memo.has(key)) return memo.get(key)!;
  let def: unknown;
  if (version) {
    const [row] = await sql<{ definition: unknown }[]>`select definition from template_versions where template_id = ${id} and version = ${version}`;
    def = row?.definition;
  }
  if (!def) {
    const [row] = await sql<{ definition: unknown }[]>`select definition from templates where id = ${id} and status <> 'archived'`;
    def = row?.definition;
  }
  if (!def) return null;
  const tpl = parseTemplate(def);
  if (version) memo.set(key, tpl);
  return tpl;
}

export async function listTemplates(opts: { kind?: string; style?: string; includeDrafts?: boolean } = {}): Promise<TemplateRow[]> {
  const rows = await sql<{ id: string; version: number; kind: string; style: string; name: string; tier: 'free' | 'premium'; status: TemplateRow['status']; preview_url: string | null }[]>`
    select id, version, kind, style, name, tier, status, preview_url from templates
    where ${opts.includeDrafts ? sql`status <> 'archived'` : sql`status = 'published'`}
      ${opts.kind ? sql`and kind = ${opts.kind}` : sql``}
      ${opts.style ? sql`and style = ${opts.style}` : sql``}
    order by sort asc, tier asc, name asc`;
  return rows.map((r) => ({ id: r.id, version: r.version, kind: r.kind, style: r.style, name: r.name, tier: r.tier, status: r.status, previewUrl: r.preview_url }));
}

/** Validate + upsert a template definition and snapshot its version. Used by seed + admin. */
export async function upsertTemplate(def: unknown, opts: { status?: 'draft' | 'published'; createdBy?: string | null; previewUrl?: string | null; sort?: number } = {}): Promise<Template> {
  const tpl = parseTemplate(def);
  const status = opts.status ?? 'published';
  await sql.begin(async (tx) => {
    await tx`
      insert into templates (id, version, kind, style, name, tier, status, definition, preview_url, sort, published_at)
      values (${tpl.id}, ${tpl.version}, ${tpl.kind}, ${tpl.style}, ${tpl.name}, ${tpl.license.tier}, ${status}, ${tx.json(tpl as never)}, ${opts.previewUrl ?? null}, ${opts.sort ?? 0}, ${status === 'published' ? new Date() : null})
      on conflict (id) do update set
        version = excluded.version, kind = excluded.kind, style = excluded.style, name = excluded.name, tier = excluded.tier,
        status = excluded.status, definition = excluded.definition,
        preview_url = coalesce(excluded.preview_url, templates.preview_url), sort = excluded.sort,
        published_at = coalesce(templates.published_at, excluded.published_at)`;
    await tx`
      insert into template_versions (template_id, version, definition, created_by)
      values (${tpl.id}, ${tpl.version}, ${tx.json(tpl as never)}, ${opts.createdBy ?? null})
      on conflict (template_id, version) do update set definition = excluded.definition`;
  });
  memo.delete(`${tpl.id}@${tpl.version}`);
  return tpl;
}
