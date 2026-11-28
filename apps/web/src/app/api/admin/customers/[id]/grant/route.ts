import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { grantProduct } from '@/server/admin/customers';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Manually grant a product (entitlement source = 'grant'). */
export const POST = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const userId = uuidParam((await ctx.params).id, 'customer id');
  const { productId } = await parseJson(req, z.object({ productId: z.uuid() }));
  const row = await grantProduct(userId, productId);
  await logAdminAction(admin, 'customer.grant', { userId, productId, entitlementId: row.id, created: row.created });
  return json(row, { status: row.created ? 201 : 200 });
});
