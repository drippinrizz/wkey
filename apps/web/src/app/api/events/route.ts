import { z } from 'zod';
import { withApi, parseJson, json, clientIp } from '@/server/http';
import { track, CLIENT_EVENTS } from '@/server/analytics';
import { getUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';

const Body = z.object({
  name: z.enum(CLIENT_EVENTS as [string, ...string[]]),
  props: z.record(z.string(), z.union([z.string().max(200), z.number(), z.boolean(), z.null()])).default({}),
  anonId: z.string().max(64).optional(),
  path: z.string().max(300).optional(),
});

export const POST = withApi(async (req) => {
  await rateLimit(`events:${clientIp(req)}`, 120, 60);
  const body = await parseJson(req, Body, 8 * 1024);
  const user = await getUser().catch(() => null);
  await track(body.name as never, body.props, { userId: user?.id, anonId: body.anonId, path: body.path });
  return json({ ok: true });
});
