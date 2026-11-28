import { z } from 'zod';
import { withApi, parseJson, json, notFound, HttpError } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { serverEnv, devAdaptersAllowed } from '@/lib/env';
import { sql } from '@/server/db';
import { fulfillOrder, markOrderUnpaid } from '@/server/commerce/fulfill';

/** Dev payment simulator (paymentsMode=dev only; refused in production). Calls the same fulfillOrder() as the Stripe webhook. */
export const POST = withApi(async (req) => {
  if (serverEnv().paymentsMode !== 'dev' || !devAdaptersAllowed()) throw notFound();
  const user = await requireUser();
  await rateLimit(`dev-pay:${user.id}`, 30, 60);
  const { orderId, action } = await parseJson(req, z.object({ orderId: z.uuid(), action: z.enum(['pay', 'cancel']) }), 4 * 1024);
  const [order] = await sql<{ status: string; provider: string }[]>`select status, provider from orders where id = ${orderId} and user_id = ${user.id}`;
  if (!order || order.provider !== 'dev') throw notFound('Order');
  if (action === 'cancel') {
    await markOrderUnpaid(orderId, 'expired');
    return json({ ok: true, redirect: '/cart?canceled=1' });
  }
  if (order.status !== 'pending' && order.status !== 'fulfilled') {
    throw new HttpError(409, 'order_closed', `This order is ${order.status} — start a new checkout from your cart.`);
  }
  await fulfillOrder(orderId, { provider: 'dev' });
  return json({ ok: true, redirect: `/checkout/success?order=${orderId}` });
});
