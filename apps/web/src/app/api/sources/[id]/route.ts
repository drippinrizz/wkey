import type { NextRequest } from 'next/server';
import { withApi, parseJson, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { UpdateSourceInput, deleteSource, getOwnedSource, updateSource } from '@/server/sources';

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi<Ctx>(async (_req: NextRequest, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json({ source: await getOwnedSource(user.id, id) });
});

/** PATCH { name?, enabled?, config? } — config is the full widget config (validated per widget type). */
export const PATCH = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const input = await parseJson(req, UpdateSourceInput, 64 * 1024);
  return json({ source: await updateSource(user.id, id, input) });
});

export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await deleteSource(user.id, id);
  return json({ ok: true });
});
