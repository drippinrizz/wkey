import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { uuidParam } from '@/server/admin/audit';
import { ListingFileBody, createListingFileUpload } from '@/server/market/listings';

type Ctx = { params: Promise<{ id: string }> };

/** Reserve a listing file: returns a presigned PUT URL. Finish with POST files/[fileId]. */
export const POST = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const body = await parseJson(req, ListingFileBody, 8192);
  return json(await createListingFileUpload(user.id, uuidParam(id, 'listing'), body), { status: 201 });
});
