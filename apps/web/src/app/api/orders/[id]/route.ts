import { withApi, json, notFound } from '@/server/http';
import { requireUser } from '@/server/auth';
import { getOrderForUser, publicOrder } from '@/server/commerce/orders';

/** Owner-only order status (polled by /checkout/success). Other users' orders read as 404. */
export const GET = withApi<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const order = await getOrderForUser(id, user.id);
  if (!order) throw notFound('Order');
  return json(publicOrder(order), { headers: { 'Cache-Control': 'no-store' } });
});
