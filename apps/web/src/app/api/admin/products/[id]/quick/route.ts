import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { ProductQuickInput } from '@/server/admin/validation';
import { quickUpdateProduct } from '@/server/admin/products';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Featured / sort / status quick toggles from the product list. */
export const PATCH = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const patch = await parseJson(req, ProductQuickInput);
  const row = await quickUpdateProduct(id, patch);
  await logAdminAction(admin, 'product.quick', { productId: id, ...patch });
  return json(row);
});
