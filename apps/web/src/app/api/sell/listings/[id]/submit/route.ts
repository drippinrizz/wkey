import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { track } from '@/server/analytics';
import { uuidParam } from '@/server/admin/audit';
import { submitListing } from '@/server/market/listings';

type Ctx = { params: Promise<{ id: string }> };

export const POST = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const screening = await submitListing(user.id, uuidParam(id, 'listing'));
  void track('listing_submitted', { productId: id, aiVerdict: screening.verdict, aiReviewer: screening.reviewer }, { userId: user.id });
  // the creator sees the outcome, never the raw reasons (those are for moderators)
  return json({ ok: true, outcome: screening.verdict === 'approved' ? 'live' : screening.verdict === 'rejected' ? 'rejected' : 'in_review' });
});
