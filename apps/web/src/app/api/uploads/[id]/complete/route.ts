import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { completeUpload } from '@/server/studio/uploads';

export const POST = withApi<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const user = await requireUser();
  await rateLimit(`uploads-complete:${user.id}`, 60, 60);
  const { id } = await ctx.params;
  return json(await completeUpload(user.id, id));
});
