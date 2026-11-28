import { withApi, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { markOrderRefunded } from '@/server/admin/orders';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Records a refund in WKeyClub and revokes the order's access. Money is refunded in Stripe. */
export const POST = withApi<Ctx>(async (_req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const res = await markOrderRefunded(id);
  await logAdminAction(admin, 'order.refund', { orderId: id, ...res });
  return json(res);
});
