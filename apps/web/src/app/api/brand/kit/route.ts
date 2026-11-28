import { z } from 'zod';
import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { generateKit } from '@/server/studio/brand-kit';

/** "Generate my kit": one project per kit kind for the chosen style. */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`kit:${user.id}`, 5, 300);
  const { style } = await parseJson(req, z.object({ style: z.string().max(40) }), 1024);
  return json(await generateKit(user, style));
});
