import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { assetSignedUrl } from '@/server/studio/uploads';

/** Signed display URL for an `asset://<id>` image (owner only). */
export const GET = withApi<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json(await assetSignedUrl(user.id, id), { headers: { 'Cache-Control': 'private, no-store' } });
});
