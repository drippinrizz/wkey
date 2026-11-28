import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { track } from '@/server/analytics';
import { SellerBody, SellerPatchBody, becomeSeller, getSeller, updateSeller } from '@/server/market/sellers';

export const GET = withApi(async () => {
  const user = await requireUser();
  return json({ seller: await getSeller(user.id) }, { headers: { 'Cache-Control': 'private, no-store' } });
});

/** Open a creator store. Idempotent: returns the existing store if you already have one. */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`seller-open:${user.id}`, 5, 3600);
  const body = await parseJson(req, SellerBody, 8192);
  const seller = await becomeSeller(user.id, body);
  void track('seller_opened', { handle: seller.handle }, { userId: user.id });
  return json({ seller }, { status: 201 });
});

export const PATCH = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`seller-update:${user.id}`, 20, 3600);
  const body = await parseJson(req, SellerPatchBody, 8192);
  return json({ seller: await updateSeller(user.id, body) });
});
