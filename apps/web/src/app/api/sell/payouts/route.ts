import { z } from 'zod';
import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { track } from '@/server/analytics';
import { requestPayout } from '@/server/market/earnings';

const Body = z.object({ amountCents: z.number().int().positive() });

export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`payout-request:${user.id}`, 5, 86400);
  const body = await parseJson(req, Body, 4096);
  const payout = await requestPayout(user.id, body.amountCents);
  void track('payout_requested', { payoutId: payout.id, amountCents: body.amountCents }, { userId: user.id });
  return json(payout, { status: 201 });
});
