import 'server-only';
import { z } from 'zod';
import { MAX_PROJECT_BYTES, ProjectDocument, getArtboard, newProjectDocument, type Template } from '@wkey/templates';
import { sql } from '@/server/db';
import { HttpError, badRequest, notFound } from '@/server/http';
import { track } from '@/server/analytics';
import type { SessionUser } from '@/server/auth';
import { toolKeyForKind } from '@/lib/studio/tools';
import { assertUuid, loadStudioTemplate } from './common';

export const MAX_PROJECTS_PER_USER = 500;
export const MAX_NAME = 80;

export const ProjectName = z.string().trim().min(1).max(MAX_NAME);

export const CreateProjectBody = z.object({
  templateId: z.string().min(3).max(81),
  name: ProjectName.optional(),
  document: z.unknown().optional(),
});

export const PatchProjectBody = z
  .object({ name: ProjectName.optional(), document: z.unknown().optional() })
  .refine((b) => b.name !== undefined || b.document !== undefined, 'Nothing to update');

export interface ProjectSummary {
  id: string;
  name: string;
  tool: string;
  templateId: string;
  templateVersion: number;
  document: ProjectDocument;
  createdAt: string;
  updatedAt: string;
}

type Row = {
  id: string;
  name: string;
  tool: string;
  template_id: string;
  template_version: number;
  document: unknown;
  created_at: Date;
  updated_at: Date;
};

function mapRow(r: Row): ProjectSummary {
  const parsed = ProjectDocument.safeParse(r.document);
  return {
    id: r.id,
    name: r.name,
    tool: r.tool,
    templateId: r.template_id,
    templateVersion: r.template_version,
    document: parsed.success ? parsed.data : newProjectDocument(r.template_id, r.template_version, ''),
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  };
}

/**
 * Validate a client document: schema, size cap, template binding. Returns the parsed document.
 * Throws 400/413. (Override filtering for locked layers happens again at resolve time.)
 */
export function validateDocument(input: unknown, template: Template): ProjectDocument {
  const bytes = Buffer.byteLength(JSON.stringify(input ?? null), 'utf8');
  if (bytes > MAX_PROJECT_BYTES) throw new HttpError(413, 'too_large', `Project is too large (${Math.round(bytes / 1024)} KB, max ${MAX_PROJECT_BYTES / 1024} KB)`);
  const parsed = ProjectDocument.safeParse(input);
  if (!parsed.success) throw badRequest('Invalid project document', z.flattenError(parsed.error));
  const doc = parsed.data;
  if (doc.templateId !== template.id) throw badRequest('Document belongs to a different template');
  // pin to the version actually loaded (a client can't pin itself to an unpublished draft version)
  if (doc.templateVersion > template.version) doc.templateVersion = template.version;
  if (!template.artboards.some((a) => a.id === doc.artboardId)) doc.artboardId = template.artboards[0].id;
  for (const abId of Object.keys(doc.artboards)) {
    if (!template.artboards.some((a) => a.id === abId)) delete doc.artboards[abId];
  }
  for (const edits of Object.values(doc.artboards)) {
    if (edits.added.some((l) => !l.id.startsWith('u_'))) throw badRequest('User layer ids must start with u_');
    const ids = new Set(edits.added.map((l) => l.id));
    if (ids.size !== edits.added.length) throw badRequest('Duplicate layer ids');
  }
  return doc;
}

export async function createProject(user: SessionUser, input: z.infer<typeof CreateProjectBody>): Promise<{ id: string }> {
  const st = await loadStudioTemplate(input.templateId, { user });
  if (!st) throw notFound('Template');
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from projects where user_id = ${user.id} and deleted_at is null`;
  if (n >= MAX_PROJECTS_PER_USER) throw new HttpError(409, 'limit_reached', `You can keep up to ${MAX_PROJECTS_PER_USER} projects. Delete some to make room.`);
  const tpl = st.template;
  const doc = input.document !== undefined ? validateDocument(input.document, tpl) : newProjectDocument(tpl.id, tpl.version, tpl.artboards[0].id);
  const name = input.name ?? tpl.name;
  const [row] = await sql<{ id: string }[]>`
    insert into projects (user_id, template_id, template_version, tool, name, document)
    values (${user.id}, ${tpl.id}, ${doc.templateVersion || tpl.version}, ${toolKeyForKind(tpl.kind)}, ${name}, ${sql.json(doc as never)})
    returning id`;
  await track('open_tool', { tool: toolKeyForKind(tpl.kind), templateId: tpl.id, created: true }, { userId: user.id });
  return { id: row.id };
}

export async function listProjects(userId: string, limit = 200): Promise<ProjectSummary[]> {
  const rows = await sql<Row[]>`
    select id, name, tool, template_id, template_version, document, created_at, updated_at
    from projects where user_id = ${userId} and deleted_at is null
    order by updated_at desc limit ${Math.min(limit, MAX_PROJECTS_PER_USER)}`;
  return rows.map(mapRow);
}

/** Owner-only read. Missing, deleted and foreign projects are all 404 (no existence leak). */
export async function getProject(userId: string, id: string): Promise<ProjectSummary> {
  assertUuid(id, 'Project');
  const [row] = await sql<Row[]>`
    select id, name, tool, template_id, template_version, document, created_at, updated_at
    from projects where id = ${id} and user_id = ${userId} and deleted_at is null`;
  if (!row) throw notFound('Project');
  return mapRow(row);
}

/** `firstSaveOfSession`: the previous save was > 30 min ago (analytics: one project_saved per editing session). */
export async function updateProject(user: SessionUser, id: string, input: z.infer<typeof PatchProjectBody>): Promise<ProjectSummary & { firstSaveOfSession: boolean }> {
  const current = await getProject(user.id, id);
  let doc: ProjectDocument | undefined;
  if (input.document !== undefined) {
    const raw = input.document as { templateVersion?: unknown } | null;
    const version = typeof raw?.templateVersion === 'number' ? raw.templateVersion : current.templateVersion;
    const st = await loadStudioTemplate(current.templateId, { version, user, allowArchived: true });
    if (!st) throw notFound('Template');
    doc = validateDocument(input.document, st.template);
  }
  const [row] = await sql<Row[]>`
    update projects set
      name = coalesce(${input.name ?? null}, name),
      document = coalesce(${doc ? sql.json(doc as never) : null}, document),
      template_version = coalesce(${doc?.templateVersion ?? null}, template_version)
    where id = ${id} and user_id = ${user.id} and deleted_at is null
    returning id, name, tool, template_id, template_version, document, created_at, updated_at`;
  if (!row) throw notFound('Project');
  const firstSaveOfSession = Date.now() - new Date(current.updatedAt).getTime() > 30 * 60 * 1000 || current.createdAt === current.updatedAt;
  return { ...mapRow(row), firstSaveOfSession };
}

export async function deleteProject(userId: string, id: string): Promise<void> {
  assertUuid(id, 'Project');
  const rows = await sql`update projects set deleted_at = now() where id = ${id} and user_id = ${userId} and deleted_at is null returning id`;
  if (!rows.length) throw notFound('Project');
}

/** Artboard of a document that exists in the template. */
export function artboardOf(template: Template, doc: ProjectDocument, artboardId?: string) {
  return getArtboard(template, artboardId ?? doc.artboardId);
}
