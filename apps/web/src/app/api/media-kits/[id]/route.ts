import { withApi, parseJson, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { UpdateKitInput, deleteKit, getOwnedKit, updateKit } from '@/server/media-kits';

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json({ kit: await getOwnedKit(user.id, id) });
});

/** PATCH { data?, slug?, published? } — data is the full MediaKitData (validated; empty stats stay null). */
export const PATCH = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  await rateLimit(`kits:write:${user.id}`, 120, 60);
  const { id } = await ctx.params;
  const input = await parseJson(req, UpdateKitInput, 128 * 1024);
  return json({ kit: await updateKit(user.id, id, input) });
});

export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await deleteKit(user.id, id);
  return json({ ok: true });
});
