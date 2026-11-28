import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { createCreditCheckout } from '@/server/credits';
import { CREDIT_PACKS } from '@/lib/credits';

const Body = z.object({ pack: z.enum(CREDIT_PACKS.map((p) => p.id) as [string, ...string[]]) });

/** Start buying an AI credit pack. Returns the Stripe Checkout URL. */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`credits-checkout:${user.id}`, 10, 60);
  const { pack } = await parseJson(req, Body, 1024);
  const { url } = await createCreditCheckout({ id: user.id, email: user.email ?? null }, pack as (typeof CREDIT_PACKS)[number]['id']);
  return json({ url });
});
