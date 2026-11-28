import { withApi, json, parseJson } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { UpdatePayoutBody, listPayouts, updatePayout } from '@/server/admin/market';

export const GET = withApi(async (req) => {
  await requireAdmin();
  const status = req.nextUrl.searchParams.get('status');
  const valid = ['requested', 'paid', 'failed'] as const;
  const s = (valid as readonly string[]).includes(status ?? '') ? (status as (typeof valid)[number]) : undefined;
  return json({ payouts: await listPayouts(s) }, { headers: { 'Cache-Control': 'private, no-store' } });
});

export const POST = withApi(async (req) => {
  const admin = await requireAdmin();
  const body = await parseJson(req, UpdatePayoutBody, 8192);
  await updatePayout(admin, body);
  return json({ ok: true });
});
