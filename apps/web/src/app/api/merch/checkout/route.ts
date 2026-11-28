import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { createMerchCheckout } from '@/server/merch-orders';

const Body = z.object({
  items: z
    .array(z.object({ variantId: z.string().regex(/^\d{1,12}:\d{1,12}$/), quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(20),
});

/** Prices the bag from WooCommerce and returns a Stripe Checkout URL. No account needed. */
export const POST = withApi(async (req) => {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  await rateLimit(`merch:${ip}`, 20, 60);
  const { items } = await parseJson(req, Body, 8 * 1024);
  return json({ url: await createMerchCheckout(items) });
});
