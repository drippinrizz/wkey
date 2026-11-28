import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { listAssets } from '@/server/studio/uploads';

/** The user's recent image assets (uploads, cut-outs, brand images) for the "My uploads" picker. */
export const GET = withApi(async () => {
  const user = await requireUser();
  return json({ assets: await listAssets(user.id) }, { headers: { 'Cache-Control': 'private, no-store' } });
});
