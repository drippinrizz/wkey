import { withApi, parseJson, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { CreateSourceInput, createSource, listSources } from '@/server/sources';

/** GET /api/sources — the caller's browser sources (widgets + overlay/screen projects). */
export const GET = withApi(async () => {
  const user = await requireUser();
  return json({ sources: await listSources(user.id) });
});

/**
 * POST /api/sources
 *   { kind: 'widget', widgetType, name?, config? }      → new widget source
 *   { kind: 'overlay'|'screen', projectId, name? }      → source for a studio project (idempotent per project)
 * → { id, token, url }
 */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`sources:create:${user.id}`, 30, 60);
  const input = await parseJson(req, CreateSourceInput, 64 * 1024);
  const { id, token, url, created } = await createSource(user.id, input);
  return json({ id, token, url }, { status: created ? 201 : 200 });
});
