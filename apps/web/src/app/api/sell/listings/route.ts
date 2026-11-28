import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { track } from '@/server/analytics';
import { ListingBody, createListing, listListings } from '@/server/market/listings';

export const GET = withApi(async () => {
  const user = await requireUser();
  return json({ listings: await listListings(user.id) }, { headers: { 'Cache-Control': 'private, no-store' } });
});

export const POST = withApi(async (req) => {
  const user = await requireUser();
  const body = await parseJson(req, ListingBody, 32 * 1024);
  const created = await createListing(user.id, body);
  void track('listing_created', { productId: created.id, kind: body.kind, priceCents: body.priceCents }, { userId: user.id });
  return json(created, { status: 201 });
});
