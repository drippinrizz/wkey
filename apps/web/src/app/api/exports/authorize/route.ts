import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { AuthorizeBody, authorizeClientExport } from '@/server/studio/exports';

/** Entitlement gate before the browser records a WebM with MediaRecorder. */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  const body = await parseJson(req, AuthorizeBody, 2048);
  return json(await authorizeClientExport(user, body));
});
