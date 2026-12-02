import { requireUser } from '@/server/auth';
import { getBuddy } from '@/server/buddy';
import { camKey } from '@/server/buddy-signals';
import { forbidden, notFound, withApi } from '@/server/http';
import { buddyAccess } from '@/server/buddy-plans';

export const GET = withApi(async () => {
  const user = await requireUser();
  const buddy = await getBuddy(user.id);
  if (!buddy) throw notFound('Buddy');
  const access=await buddyAccess(user.id);
  if (!access.legacy || access.plan) throw forbidden('Use the hosted gameplay connection on the Stream tab.');
  return Response.json({ url:new URL('/api/s/'+buddy.token+'/cam', buddy.url).href, key:camKey(buddy.token) },
    { headers:{'Cache-Control':'no-store'} });
});
