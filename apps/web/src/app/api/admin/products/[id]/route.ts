import { withApi, parseJson, json, notFound } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { ProductInput } from '@/server/admin/validation';
import { deleteProduct, getAdminProduct, updateProduct } from '@/server/admin/products';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const detail = await getAdminProduct(id);
  if (!detail) throw notFound('Product');
  return json(detail);
});

export const PUT = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const input = await parseJson(req, ProductInput);
  await updateProduct(id, input);
  await logAdminAction(admin, 'product.update', { productId: id, slug: input.slug, status: input.status, priceCents: input.priceCents });
  return json({ id });
});

/** Hard delete — refused (409) once a product has orders or entitlements; archive instead. */
export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  await deleteProduct(id);
  await logAdminAction(admin, 'product.delete', { productId: id });
  return json({ ok: true });
});
