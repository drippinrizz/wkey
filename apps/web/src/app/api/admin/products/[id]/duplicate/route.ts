import { withApi, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { duplicateProduct } from '@/server/admin/products';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

export const POST = withApi<Ctx>(async (_req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const copy = await duplicateProduct(id);
  await logAdminAction(admin, 'product.duplicate', { productId: id, copyId: copy.id });
  return json(copy, { status: 201 });
});
