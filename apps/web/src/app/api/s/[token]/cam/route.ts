import { CamInput } from '@/lib/buddy/signals';
import { getPublicBuddy, TOKEN_RE } from '@/server/buddy';
import { camKey, publishCam } from '@/server/buddy-signals';
import { safeEqual } from '@/server/crypto';
import { forbidden, notFound, parseJson, withApi } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { buddyAccess } from '@/server/buddy-plans';

export const POST = withApi<{params:Promise<{token:string}>}>(async (req, ctx) => {
  const receivedAt = Date.now();
  const { token } = await ctx.params;
  if (!TOKEN_RE.test(token) || !safeEqual(req.headers.get('authorization') ?? '', 'Bearer '+camKey(token))) throw forbidden();
  const { id, observation } = await parseJson(req, CamInput, 4096);
  const source = await getPublicBuddy(token);
  if (!source) throw notFound('Buddy');
  const access=await buddyAccess(source.ownerId);
  if (access.plan || !access.legacy) throw forbidden('Connect gameplay from the Stream tab to use your plan hours.');
  await rateLimit('buddy:cam:'+source.sourceId, 120, 60);
  await publishCam(token, { source:'cam', id, receivedAt, observation });
  return Response.json({ id, receivedAt }, {status:202, headers:{'Cache-Control':'no-store'}});
}, {crossOrigin:true});
