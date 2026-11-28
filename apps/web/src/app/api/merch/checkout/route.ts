import { z } from 'zod';
import { withApi, parseJson, json, HttpError } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { merchCheckoutUrl, merchEnabled } from '@/server/merch';

const Body = z.object({
  items: z
    .array(z.object({ variantId: z.string().min(1).max(100), quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(20),
});

/** Turns the merch bag into a Fourthwall cart and returns the hosted checkout URL. No account needed. */
export const POST = withApi(async (req) => {
  if (!merchEnabled()) throw new HttpError(503, 'merch_off', 'Merch checkout is not set up yet');
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  await rateLimit(`merch:${ip}`, 20, 60);
  const { items } = await parseJson(req, Body, 8 * 1024);
  try {
    return json({ url: await merchCheckoutUrl(items) });
  } catch (e) {
    console.error('[merch] checkout', e);
    throw new HttpError(502, 'merch_checkout', 'Could not start checkout. Try again in a moment');
  }
});
