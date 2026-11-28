import { withApi, parseJson, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { CheckoutBody, createCheckout } from '@/server/commerce/checkout';

export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`checkout:${user.id}`, 10, 60);
  const body = await parseJson(req, CheckoutBody, 32 * 1024);
  const result = await createCheckout({ user: { id: user.id, email: user.email }, items: body.items, promoCode: body.promoCode, attribution: body.attribution });
  return result.kind === 'redirect' ? json({ kind: 'redirect', url: result.url }) : json({ kind: 'fulfilled', orderId: result.orderId });
});
