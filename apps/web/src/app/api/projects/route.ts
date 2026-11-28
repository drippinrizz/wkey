import { MAX_PROJECT_BYTES } from '@wkey/templates';
import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { CreateProjectBody, createProject, listProjects } from '@/server/studio/projects';

export const GET = withApi(async () => {
  const user = await requireUser();
  const projects = await listProjects(user.id);
  return json({ projects: projects.map(({ document, ...p }) => ({ ...p, artboardId: document.artboardId })) }, { headers: { 'Cache-Control': 'private, no-store' } });
});

export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`projects-create:${user.id}`, 30, 60);
  const body = await parseJson(req, CreateProjectBody, MAX_PROJECT_BYTES + 4096);
  return json(await createProject(user, body), { status: 201 });
});
