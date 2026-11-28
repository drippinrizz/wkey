import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { claimFreeProduct } from '@/server/commerce/claim';

export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`claim:${user.id}`, 30, 60);
  const { slug } = await parseJson(req, z.object({ slug: z.string().trim().min(1).max(120) }), 4 * 1024);
  const res = await claimFreeProduct({ id: user.id, email: user.email }, slug);
  return json({ ok: true, alreadyOwned: res.alreadyOwned, orderId: res.orderId });
});
