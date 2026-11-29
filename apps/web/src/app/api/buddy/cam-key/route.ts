import { requireUser } from '@/server/auth';
import { getBuddy } from '@/server/buddy';
import { camKey } from '@/server/buddy-signals';
import { notFound, withApi } from '@/server/http';

export const GET = withApi(async () => {
  const user = await requireUser();
  const buddy = await getBuddy(user.id);
  if (!buddy) throw notFound('Buddy');
  return Response.json({ url:new URL('/api/s/'+buddy.token+'/cam', buddy.url).href, key:camKey(buddy.token) },
    { headers:{'Cache-Control':'no-store'} });
});
