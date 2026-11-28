import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { uuidParam } from '@/server/admin/audit';
import { ListingPatchBody, deleteListing, getListing, updateListing } from '@/server/market/listings';

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json({ listing: await getListing(user.id, uuidParam(id, 'listing')) }, { headers: { 'Cache-Control': 'private, no-store' } });
});

export const PATCH = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const body = await parseJson(req, ListingPatchBody, 32 * 1024);
  await updateListing(user.id, uuidParam(id, 'listing'), body);
  return json({ ok: true });
});

export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await deleteListing(user.id, uuidParam(id, 'listing'));
  return json({ ok: true });
});
