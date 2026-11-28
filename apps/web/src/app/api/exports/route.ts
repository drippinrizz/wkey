import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { ExportBody, requestExport } from '@/server/studio/exports';

export const maxDuration = 60;

export const POST = withApi(async (req) => {
  const user = await requireUser();
  const body = await parseJson(req, ExportBody, 4096);
  return json(await requestExport(user, body));
});
