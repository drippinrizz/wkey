import { NextResponse } from 'next/server';
import { withApi, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { deleteProductFile, productFileDownloadUrl } from '@/server/admin/products';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string; fileId: string }> };

/** Admin download → 302 to a short-lived signed URL. */
export const GET = withApi<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  const p = await ctx.params;
  const url = await productFileDownloadUrl(uuidParam(p.id), uuidParam(p.fileId, 'file id'));
  return NextResponse.redirect(url, { status: 302 });
});

export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const admin = await requireAdmin();
  const p = await ctx.params;
  const id = uuidParam(p.id);
  const fileId = uuidParam(p.fileId, 'file id');
  await deleteProductFile(id, fileId);
  await logAdminAction(admin, 'product.file_delete', { productId: id, fileId });
  return json({ ok: true });
});
