import { withApi, json, parseJson } from '@/server/http';
import { requireModerator } from '@/server/auth';
import { DecideBody, decideListing } from '@/server/admin/market';

export const POST = withApi(async (req) => {
  const mod = await requireModerator();
  const body = await parseJson(req, DecideBody, 8192);
  await decideListing(mod, body);
  return json({ ok: true });
});
