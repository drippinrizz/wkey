import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { rotateSourceToken } from '@/server/sources';

type Ctx = { params: Promise<{ id: string }> };

/** POST — issue a new token; the previous OBS URL stops working immediately. */
export const POST = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  await rateLimit(`sources:rotate:${user.id}`, 20, 60);
  const { id } = await ctx.params;
  return json(await rotateSourceToken(user.id, id));
});
