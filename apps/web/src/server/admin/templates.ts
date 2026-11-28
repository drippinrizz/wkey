import 'server-only';
import { parseTemplate, type Template } from '@wkey/templates';
import { sql } from '@/server/db';
import { HttpError, notFound } from '@/server/http';
import { upsertTemplate } from '@/server/templates';
import { sameDefinition, validateTemplateDefinition, type TemplateIssue } from './validation';

/**
 * Admin template publishing.
 *
 * Versioning rules (enforced here, not in the UI):
 *  - Once a template has been published, the definition stored at its current `version` is
 *    immutable: publishing a CHANGED definition requires `version` > current. Republishing an
 *    identical definition (e.g. un-archiving) is allowed.
 *  - Version numbers never go down for a template that has been published.
 *  - Every published version stays in `template_versions` so projects pinned to it keep rendering.
 *  - "Save draft" on a LIVE template never touches the live row: the draft is stored as a pending
 *    row in `template_versions` with version > live version (no project can pin to it, since
 *    projects pin `templates.version`). Publishing that version later promotes it.
 *  - "Save draft" on a never-published / archived template writes the row with status = draft.
 */

/** Max JSON body for template saves/validation. */
export const TEMPLATE_BODY_LIMIT = 2 * 1024 * 1024;

export interface AdminTemplateRow {
  id: string;
  version: number;
  kind: string;
  style: string;
  name: string;
  tier: 'free' | 'premium';
  status: 'draft' | 'published' | 'archived';
  previewUrl: string | null;
  sort: number;
  usedBy: number;
  projects: number;
  exports30d: number;
  pendingVersion: number | null;
  updatedAt: Date;
  publishedAt: Date | null;
}

export async function listAdminTemplates(f: { status?: string; kind?: string; q?: string } = {}): Promise<AdminTemplateRow[]> {
  const like = f.q ? `%${f.q.replace(/[%_\\]/g, (m) => '\\' + m)}%` : null;
  const rows = await sql<{
    id: string; version: number; kind: string; style: string; name: string; tier: 'free' | 'premium'; status: AdminTemplateRow['status']; preview_url: string | null; sort: number;
    used_by: number; projects: number; exports: number; pending: number | null; updated_at: Date; published_at: Date | null;
  }[]>`
    select t.id, t.version, t.kind, t.style, t.name, t.tier, t.status, t.preview_url, t.sort, t.updated_at, t.published_at,
      (select count(*) from product_templates pt where pt.template_id = t.id)::int as used_by,
      (select count(*) from projects pr where pr.template_id = t.id and pr.deleted_at is null)::int as projects,
      (select count(*) from export_jobs ej where ej.template_id = t.id and ej.created_at >= now() - interval '30 days')::int as exports,
      (select max(v.version) from template_versions v where v.template_id = t.id and v.version > t.version) as pending
    from templates t
    where true
      ${f.status ? sql`and t.status = ${f.status}` : sql``}
      ${f.kind ? sql`and t.kind = ${f.kind}` : sql``}
      ${like ? sql`and (t.id ilike ${like} or t.name ilike ${like})` : sql``}
    order by t.status = 'archived', t.sort asc, t.kind, t.name`;
  return rows.map((r) => ({
    id: r.id,
    version: r.version,
    kind: r.kind,
    style: r.style,
    name: r.name,
    tier: r.tier,
    status: r.status,
    previewUrl: r.preview_url,
    sort: r.sort,
    usedBy: r.used_by,
    projects: r.projects,
    exports30d: r.exports,
    pendingVersion: r.pending,
    updatedAt: r.updated_at,
    publishedAt: r.published_at,
  }));
}

export interface TemplateVersionRow {
  version: number;
  createdAt: Date;
  createdByEmail: string | null;
  /** live = current published row; pending = draft newer than live; history = older */
  state: 'live' | 'current' | 'pending' | 'history';
  projects: number;
}

export interface AdminTemplateDetail {
  id: string;
  version: number;
  status: 'draft' | 'published' | 'archived';
  tier: string;
  sort: number;
  previewUrl: string | null;
  publishedAt: Date | null;
  updatedAt: Date;
  /** definition to load into the editor: pending draft if one exists, else the current row */
  editorDefinition: unknown;
  editorVersion: number;
  /** definition of the templates row itself (live / current) */
  currentDefinition: unknown;
  versions: TemplateVersionRow[];
  usedBy: { id: string; name: string; slug: string; status: string }[];
}

export async function getAdminTemplate(id: string): Promise<AdminTemplateDetail | null> {
  const [t] = await sql<{ id: string; version: number; status: AdminTemplateDetail['status']; tier: string; sort: number; preview_url: string | null; published_at: Date | null; updated_at: Date; definition: unknown }[]>`
    select id, version, status, tier, sort, preview_url, published_at, updated_at, definition from templates where id = ${id}`;
  if (!t) return null;
  const versions = await sql<{ version: number; created_at: Date; email: string | null; definition: unknown; projects: number }[]>`
    select v.version, v.created_at, p.email, v.definition,
      (select count(*) from projects pr where pr.template_id = v.template_id and pr.template_version = v.version and pr.deleted_at is null)::int as projects
    from template_versions v left join profiles p on p.id = v.created_by
    where v.template_id = ${id} order by v.version desc`;
  const pending = versions.find((v) => v.version > t.version);
  const usedBy = await sql<{ id: string; name: string; slug: string; status: string }[]>`
    select p.id, p.name, p.slug, p.status from product_templates pt join products p on p.id = pt.product_id where pt.template_id = ${id} order by p.name`;
  return {
    id: t.id,
    version: t.version,
    status: t.status,
    tier: t.tier,
    sort: t.sort,
    previewUrl: t.preview_url,
    publishedAt: t.published_at,
    updatedAt: t.updated_at,
    editorDefinition: pending?.definition ?? t.definition,
    editorVersion: pending?.version ?? t.version,
    currentDefinition: t.definition,
    versions: versions.map((v) => ({
      version: v.version,
      createdAt: v.created_at,
      createdByEmail: v.email,
      state: v.version > t.version ? 'pending' : v.version === t.version ? (t.status === 'published' ? 'live' : 'current') : 'history',
      projects: v.projects,
    })),
    usedBy,
  };
}

export async function getTemplateVersionDefinition(id: string, version: number): Promise<unknown | null> {
  const [row] = await sql<{ definition: unknown }[]>`select definition from template_versions where template_id = ${id} and version = ${version}`;
  return row?.definition ?? null;
}

export class TemplateValidationError extends HttpError {
  constructor(issues: TemplateIssue[]) {
    super(400, 'invalid_template', `Template has ${issues.filter((i) => i.level === 'error').length} error(s)`, { issues });
  }
}

/** Throws a 400 with `{ issues }` unless the definition passes schema + semantic checks. */
export function assertValidTemplate(definition: unknown): { template: Template; issues: TemplateIssue[] } {
  const v = validateTemplateDefinition(definition);
  if (!v.ok || !v.template) throw new TemplateValidationError(v.issues);
  return { template: v.template, issues: v.issues };
}

export interface SaveTemplateResult {
  id: string;
  version: number;
  status: 'draft' | 'published';
  /** draft stored as a pending version next to a live template */
  pending: boolean;
  created: boolean;
  warnings: TemplateIssue[];
}

/**
 * Pure versioning decision (unit-tested). `current` = the existing templates row, if any.
 */
export function decideTemplateSave(
  next: { version: number; definition: unknown },
  current: { version: number; status: string; publishedAt: Date | null; definition: unknown } | null,
  action: 'draft' | 'publish',
): { kind: 'upsert'; status: 'draft' | 'published' } | { kind: 'pending' } | { kind: 'reject'; code: string; message: string; currentVersion: number } {
  if (!current) return { kind: 'upsert', status: action === 'publish' ? 'published' : 'draft' };
  const everPublished = !!current.publishedAt;
  const same = sameDefinition(next.definition, current.definition);
  if (everPublished && next.version < current.version) {
    return { kind: 'reject', code: 'version_conflict', message: `Version ${next.version} is older than the current version ${current.version}`, currentVersion: current.version };
  }
  if (action === 'publish') {
    if (everPublished && next.version === current.version && !same) {
      return {
        kind: 'reject',
        code: 'version_bump_required',
        message: `v${current.version} is already published and immutable — bump "version" to ${current.version + 1} to publish changes`,
        currentVersion: current.version,
      };
    }
    return { kind: 'upsert', status: 'published' };
  }
  // draft
  if (current.status === 'published') {
    if (next.version <= current.version) {
      if (same) return { kind: 'reject', code: 'no_changes', message: 'No changes from the live version', currentVersion: current.version };
      return {
        kind: 'reject',
        code: 'version_bump_required',
        message: `v${current.version} is live — drafts of a live template must use version ${current.version + 1} or higher`,
        currentVersion: current.version,
      };
    }
    return { kind: 'pending' };
  }
  return { kind: 'upsert', status: 'draft' };
}

export async function saveTemplate(definition: unknown, opts: { action: 'draft' | 'publish'; adminId: string; expectedId?: string; createOnly?: boolean }): Promise<SaveTemplateResult> {
  const { template, issues } = assertValidTemplate(definition);
  if (opts.expectedId && opts.expectedId !== template.id) {
    throw new HttpError(400, 'id_mismatch', `The JSON "id" (${template.id}) does not match this template (${opts.expectedId}). Create a new template to change ids.`);
  }
  const [current] = await sql<{ version: number; status: string; published_at: Date | null; definition: unknown; sort: number }[]>`
    select version, status, published_at, definition, sort from templates where id = ${template.id}`;
  if (opts.createOnly && current) {
    throw new HttpError(409, 'id_taken', `A template with id "${template.id}" already exists — open it to edit, or change the id`, { fieldErrors: { id: ['already exists'] } });
  }
  const currentNorm = current ? { version: current.version, status: current.status, publishedAt: current.published_at, definition: normalize(current.definition) } : null;
  const decision = decideTemplateSave({ version: template.version, definition: template }, currentNorm, opts.action);
  const warnings = issues.filter((i) => i.level === 'warning');
  if (decision.kind === 'reject') throw new HttpError(409, decision.code, decision.message, { currentVersion: decision.currentVersion });
  if (decision.kind === 'pending') {
    await sql`
      insert into template_versions (template_id, version, definition, created_by)
      values (${template.id}, ${template.version}, ${sql.json(template as never)}, ${opts.adminId})
      on conflict (template_id, version) do update set definition = excluded.definition, created_by = excluded.created_by, created_at = now()`;
    return { id: template.id, version: template.version, status: 'draft', pending: true, created: false, warnings };
  }
  // the published history of this template must stay immutable even via upsertTemplate's on-conflict
  if (current && current.published_at) {
    const [hist] = await sql<{ definition: unknown }[]>`select definition from template_versions where template_id = ${template.id} and version = ${template.version} and version <= ${current.version}`;
    if (hist && !sameDefinition(normalize(hist.definition), template)) {
      throw new HttpError(409, 'version_bump_required', `v${template.version} already exists in the published history — use a higher version`, { currentVersion: current.version });
    }
  }
  // (pending drafts with an even higher version stay pending)
  await upsertTemplate(template, { status: decision.status, createdBy: opts.adminId, sort: current?.sort ?? 0 });
  return { id: template.id, version: template.version, status: decision.status, pending: false, created: !current, warnings };
}

function normalize(def: unknown): unknown {
  try {
    return parseTemplate(def);
  } catch {
    return def;
  }
}

export async function setTemplateStatus(id: string, status: 'archived' | 'published' | 'draft'): Promise<{ status: string }> {
  const [t] = await sql<{ status: string; published_at: Date | null }[]>`select status, published_at from templates where id = ${id}`;
  if (!t) throw notFound('Template');
  if (status === 'published' && !t.published_at && t.status === 'draft') {
    // first publish must go through saveTemplate (validation)
    const [row] = await sql<{ definition: unknown }[]>`select definition from templates where id = ${id}`;
    assertValidTemplate(row.definition);
  }
  const [row] = await sql<{ status: string }[]>`
    update templates set status = ${status}, published_at = case when ${status} = 'published' then coalesce(published_at, now()) else published_at end
    where id = ${id} returning status`;
  return row;
}

export async function setTemplateMeta(id: string, meta: { sort?: number; previewUrl?: string | null }) {
  const [row] = await sql`
    update templates set
      sort = coalesce(${meta.sort ?? null}::int, sort),
      preview_url = case when ${meta.previewUrl !== undefined} then ${meta.previewUrl ?? null} else preview_url end
    where id = ${id} returning id`;
  if (!row) throw notFound('Template');
}

export async function discardPendingDraft(id: string): Promise<number> {
  const res = await sql`delete from template_versions v using templates t where v.template_id = t.id and t.id = ${id} and v.version > t.version`;
  return res.count;
}

export async function templateOptions(): Promise<{ id: string; name: string; kind: string; tier: string; status: string }[]> {
  return sql<{ id: string; name: string; kind: string; tier: string; status: string }[]>`
    select id, name, kind, tier, status from templates where status <> 'archived' order by kind, name`;
}
