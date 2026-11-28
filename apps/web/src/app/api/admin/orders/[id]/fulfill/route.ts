import { withApi, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { adminRegrantOrder } from '@/server/admin/orders';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Idempotent admin re-run of fulfilment for a paid order (see adminRegrantOrder). */
export const POST = withApi<Ctx>(async (_req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const res = await adminRegrantOrder(id);
  await logAdminAction(admin, 'order.fulfill', { orderId: id, ...res });
  return json(res);
});
