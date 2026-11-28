import { withApi, json } from '@/server/http';
import { requireModerator } from '@/server/auth';
import { reviewQueue } from '@/server/admin/market';

export const GET = withApi(async (req) => {
  await requireModerator();
  const status = req.nextUrl.searchParams.get('status');
  const valid = ['pending_review', 'rejected', 'approved', 'delisted'] as const;
  const s = (valid as readonly string[]).includes(status ?? '') ? (status as (typeof valid)[number]) : 'pending_review';
  return json({ items: await reviewQueue(s) }, { headers: { 'Cache-Control': 'private, no-store' } });
});
