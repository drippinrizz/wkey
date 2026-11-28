import { MAX_PROJECT_BYTES } from '@wkey/templates';
import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { track } from '@/server/analytics';
import { PatchProjectBody, deleteProject, getProject, updateProject } from '@/server/studio/projects';

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json({ project: await getProject(user.id, id) }, { headers: { 'Cache-Control': 'private, no-store' } });
});

export const PATCH = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  // autosave fires at most every ~1.5s per tab; leave room for several tabs
  await rateLimit(`projects-save:${user.id}`, 120, 60);
  const body = await parseJson(req, PatchProjectBody, MAX_PROJECT_BYTES + 4096);
  const project = await updateProject(user, id, body);
  // autosave is frequent: record one project_saved per editing session (funnel metric)
  if (body.document !== undefined && project.firstSaveOfSession) void track('project_saved', { tool: project.tool, projectId: project.id }, { userId: user.id });
  return json({ id: project.id, name: project.name, updatedAt: project.updatedAt });
});

export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await rateLimit(`projects-delete:${user.id}`, 60, 60);
  await deleteProject(user.id, id);
  return json({ ok: true });
});
