import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { getExportStatus } from '@/server/studio/exports';

export const GET = withApi<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json(await getExportStatus(user.id, id), { headers: { 'Cache-Control': 'private, no-store' } });
});
