import { getPublicBuddy, TOKEN_RE } from '@/server/buddy';
import { signalStream } from '@/server/buddy-signals';
import { clientIp, notFound, withApi } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';

export const maxDuration = 240;
export const GET = withApi<{params:Promise<{token:string}>}>(async (req, ctx) => {
  const { token } = await ctx.params;
  if (!TOKEN_RE.test(token)) throw notFound('Buddy');
  await rateLimit('buddy:stream:'+clientIp(req), 90, 60);
  const source = await getPublicBuddy(token);
  if (!source) throw notFound('Buddy');
  return new Response(signalStream(token, source.payload.buddy.channel, req.signal), {
    headers:{ 'Content-Type':'text/event-stream', 'Cache-Control':'no-store, no-transform', 'X-Accel-Buffering':'no' },
  });
});
