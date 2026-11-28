import { z } from 'zod';
import { withApi, parseJson, json, clientIp } from '@/server/http';
import { devSignIn } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { track } from '@/server/analytics';

export const POST = withApi(async (req) => {
  await rateLimit(`dev-auth:${clientIp(req)}`, 20, 60);
  const { email } = await parseJson(req, z.object({ email: z.email().max(200) }));
  const user = await devSignIn(email);
  await track('signup', { mode: 'dev' }, { userId: user.id });
  return json({ ok: true });
});
