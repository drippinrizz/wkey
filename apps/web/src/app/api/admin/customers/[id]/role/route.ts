import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { setCustomerRole } from '@/server/admin/customers';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Promote / demote. Refused for your own account. */
export const POST = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const userId = uuidParam((await ctx.params).id, 'customer id');
  const { role } = await parseJson(req, z.object({ role: z.enum(['admin', 'moderator', 'customer']) }));
  const row = await setCustomerRole(admin.id, userId, role);
  await logAdminAction(admin, 'customer.role', { userId, role });
  return json(row);
});
