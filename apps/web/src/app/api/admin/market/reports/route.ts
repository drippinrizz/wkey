import { withApi, json, parseJson } from '@/server/http';
import { requireModerator } from '@/server/auth';
import { ResolveReportBody, listReports, resolveReport } from '@/server/admin/market';

export const GET = withApi(async (req) => {
  await requireModerator();
  const status = req.nextUrl.searchParams.get('status');
  const valid = ['open', 'investigating', 'resolved', 'dismissed'] as const;
  const s = (valid as readonly string[]).includes(status ?? '') ? (status as (typeof valid)[number]) : 'open';
  return json({ reports: await listReports(s) }, { headers: { 'Cache-Control': 'private, no-store' } });
});

export const POST = withApi(async (req) => {
  const mod = await requireModerator();
  const body = await parseJson(req, ResolveReportBody, 8192);
  await resolveReport(mod, body);
  return json({ ok: true });
});
