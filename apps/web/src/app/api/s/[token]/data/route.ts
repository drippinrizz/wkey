import { withApi, parseJson, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { updateLiveData } from '@/server/sources';
import { LiveDataUpdate } from '@/lib/widgets/schema';

type Ctx = { params: Promise<{ token: string }> };

/**
 * POST /api/s/[token]/data — owner-only, same-origin live updates, e.g. { goalCurrent: 42 } or { goalIncrement: 1 }.
 * Values are entered manually by the creator; no platform data is synthesized.
 */
export const POST = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  await rateLimit(`s:data:${user.id}`, 120, 60);
  const { token } = await ctx.params;
  const update = await parseJson(req, LiveDataUpdate, 4 * 1024);
  return json({ data: await updateLiveData(user.id, token, update) });
});
