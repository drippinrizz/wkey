import { z } from 'zod';
import { withApi, parseJson, json, clientIp } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { addSubscriber } from '@/server/subscribers';

/**
 * Welcome-crate signup. A valid email is required to claim the welcome code: we store it (for the
 * monthly drops) and return the promo code. Same-origin only (withApi) and rate-limited per IP.
 */
const Body = z.object({
  email: z.email().max(254),
  source: z.string().max(40).optional(),
});

/** Kept in sync with the WELCOME15 promo seeded into promo_codes (scripts/seed-lib.ts). */
const WELCOME_CODE = 'WELCOME15';
const WELCOME_PERCENT = 15;

export const POST = withApi(async (req) => {
  await rateLimit(`subscribe:${clientIp(req)}`, 8, 60);
  const body = await parseJson(req, Body, 4 * 1024);
  const email = body.email.trim().toLowerCase();
  await addSubscriber(email, body.source ?? 'welcome_crate');
  return json({ ok: true, code: WELCOME_CODE, discountPercent: WELCOME_PERCENT });
});
