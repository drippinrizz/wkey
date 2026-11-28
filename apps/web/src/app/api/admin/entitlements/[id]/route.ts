import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { setEntitlementRevoked } from '@/server/admin/orders';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Revoke / restore a single entitlement. */
export const PATCH = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const { revoked } = await parseJson(req, z.object({ revoked: z.boolean() }));
  const row = await setEntitlementRevoked(id, revoked);
  await logAdminAction(admin, revoked ? 'entitlement.revoke' : 'entitlement.restore', { entitlementId: id, userId: row.userId, productId: row.productId });
  return json(row);
});
