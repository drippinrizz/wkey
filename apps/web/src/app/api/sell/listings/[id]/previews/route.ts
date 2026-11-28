import { z } from 'zod';
import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { uuidParam } from '@/server/admin/audit';
import { attachPreview, removePreview } from '@/server/market/listings';

type Ctx = { params: Promise<{ id: string }> };

const AttachBody = z.object({ assetId: z.uuid(), alt: z.string().trim().max(140).default('') });
const RemoveBody = z.object({ index: z.number().int().min(0).max(20) });

/** Attach a preview image from the user's uploaded assets (copied into the listing's public path). */
export const POST = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const body = await parseJson(req, AttachBody, 4096);
  await attachPreview(user.id, uuidParam(id, 'listing'), body.assetId, body.alt);
  return json({ ok: true }, { status: 201 });
});

export const DELETE = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const body = await parseJson(req, RemoveBody, 4096);
  await removePreview(user.id, uuidParam(id, 'listing'), body.index);
  return json({ ok: true });
});
