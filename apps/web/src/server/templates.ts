import 'server-only';
import { parseTemplate, type Template } from '@wkey/templates';
import { sql } from './db';
import type { TemplateRow } from './types';

/**
 * Template loading. Definitions are validated on write (admin/seed) and re-validated on read.
 * Older versions are served from template_versions so pinned projects keep rendering.
 */
const memo = new Map<string, Template>();

/**
 * Short-lived per-instance cache of the LIVE definition/list. The homepage hero and the studio
 * fetch the same few templates constantly; definitions only change on seed/admin publish
 * (upsertTemplate clears this instance's entry), so 60s staleness is fine and it keeps the
 * hottest query off the database pooler.
 */
const LIVE_TTL_MS = 60_000;
const liveMemo = new Map<string, { at: number; tpl: Template | null }>();
const listMemo = new Map<string, { at: number; rows: TemplateRow[] }>();
const fresh = (at: number) => Date.now() - at < LIVE_TTL_MS;

/**
 * Load a template definition. With `version`, older *published* versions are served from
 * template_versions (pinned projects keep rendering) — but never a version newer than the live one:
 * pending admin drafts are stored as higher versions and must stay private (`includePending` for admin tools).
 */
export async function getTemplate(id: string, version?: number, opts: { includePending?: boolean } = {}): Promise<Template | null> {
  if (!version && !opts.includePending) {
    const hit = liveMemo.get(id);
    // callers get their own copy (they used to get a freshly parsed object every time)
    if (hit && fresh(hit.at)) return hit.tpl && structuredClone(hit.tpl);
    const tpl = await loadTemplate(id);
    liveMemo.set(id, { at: Date.now(), tpl });
    return tpl && structuredClone(tpl);
  }
  return loadTemplate(id, version, opts);
}

async function loadTemplate(id: string, version?: number, opts: { includePending?: boolean } = {}): Promise<Template | null> {
  const [live] = await sql<{ version: number; definition: unknown }[]>`select version, definition from templates where id = ${id} and status <> 'archived'`;
  if (version && (opts.includePending || (live && version < live.version))) {
    const key = `${id}@${version}`;
    if (!opts.includePending && memo.has(key)) return memo.get(key)!;
    const [row] = await sql<{ definition: unknown }[]>`select definition from template_versions where template_id = ${id} and version = ${version}`;
    if (row) {
      const tpl = parseTemplate(row.definition);
      if (!opts.includePending) memo.set(key, tpl);
      return tpl;
    }
  }
  if (!live) {
    // archived templates still render for projects pinned to them
    const [archived] = await sql<{ definition: unknown }[]>`select definition from templates where id = ${id}`;
    return archived ? parseTemplate(archived.definition) : null;
  }
  return parseTemplate(live.definition);
}

export async function listTemplates(opts: { kind?: string; style?: string; includeDrafts?: boolean } = {}): Promise<TemplateRow[]> {
  if (opts.includeDrafts) return queryTemplates(opts);
  const key = `${opts.kind ?? ''}|${opts.style ?? ''}`;
  const hit = listMemo.get(key);
  if (hit && fresh(hit.at)) return hit.rows.map((r) => ({ ...r }));
  const rows = await queryTemplates(opts);
  listMemo.set(key, { at: Date.now(), rows });
  return rows.map((r) => ({ ...r }));
}

async function queryTemplates(opts: { kind?: string; style?: string; includeDrafts?: boolean }): Promise<TemplateRow[]> {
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
  liveMemo.delete(tpl.id);
  listMemo.clear();
  return tpl;
}
