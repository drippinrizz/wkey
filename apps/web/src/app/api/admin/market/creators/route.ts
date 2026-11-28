import { withApi, json, parseJson } from '@/server/http';
import { requireModerator } from '@/server/auth';
import { CreatorDecideBody, listCreatorApplications, decideCreatorApplication } from '@/server/admin/market';

export const GET = withApi(async (req) => {
  await requireModerator();
  const status = req.nextUrl.searchParams.get('status');
  const valid = ['pending', 'active', 'suspended', 'rejected'] as const;
  const s = (valid as readonly string[]).includes(status ?? '') ? (status as (typeof valid)[number]) : 'pending';
  return json({ applications: await listCreatorApplications(s) }, { headers: { 'Cache-Control': 'private, no-store' } });
});

export const POST = withApi(async (req) => {
  const mod = await requireModerator();
  const body = await parseJson(req, CreatorDecideBody, 8192);
  await decideCreatorApplication(mod, body);
  return json({ ok: true });
});
