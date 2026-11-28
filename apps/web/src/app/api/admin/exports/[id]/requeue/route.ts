import { withApi, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { requeueJob } from '@/server/admin/jobs';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Failed/canceled export job → queued (attempts + 1) for the render worker. */
export const POST = withApi<Ctx>(async (_req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id, 'job id');
  const row = await requeueJob(id);
  await logAdminAction(admin, 'export.requeue', { jobId: id, attempts: row.attempts });
  return json(row);
});
