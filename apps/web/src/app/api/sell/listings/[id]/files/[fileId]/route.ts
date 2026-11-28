import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { uuidParam } from '@/server/admin/audit';
import { completeListingFile, deleteListingFile } from '@/server/market/listings';

type Ctx = { params: Promise<{ id: string; fileId: string }> };

/** Confirm an uploaded file (verifies the stored bytes match the declaration). */
export const POST = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id, fileId } = await ctx.params;
  return json({ file: await completeListingFile(user.id, uuidParam(id, 'listing'), uuidParam(fileId, 'file')) });
});

export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id, fileId } = await ctx.params;
  await deleteListingFile(user.id, uuidParam(id, 'listing'), uuidParam(fileId, 'file'));
  return json({ ok: true });
});
