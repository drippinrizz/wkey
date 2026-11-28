import { withApi, parseJson, json, clientIp } from '@/server/http';
import { getUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { quote, publicQuote } from '@/server/commerce/pricing';
import { CartBody } from '@/server/commerce/checkout';

/** Public: re-prices a cart from the DB. Owned items are flagged when signed in. */
export const POST = withApi(async (req) => {
  await rateLimit(`quote:${clientIp(req)}`, 120, 60);
  const body = await parseJson(req, CartBody, 32 * 1024);
  const user = await getUser().catch(() => null);
  const q = await quote({ slugs: body.items, promoCode: body.promoCode, userId: user?.id });
  return json(publicQuote(q), { headers: { 'Cache-Control': 'no-store' } });
});
