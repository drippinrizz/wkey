import { withApi, parseJson, json, notFound } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { ProfilePatch, getProfile, updateProfile } from '@/server/commerce/account';

export const GET = withApi(async () => {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  if (!profile) throw notFound('Profile');
  return json({ profile }, { headers: { 'Cache-Control': 'no-store' } });
});

export const PATCH = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`account:${user.id}`, 30, 60);
  const patch = await parseJson(req, ProfilePatch, 8 * 1024);
  const profile = await updateProfile(user.id, patch);
  return json({ profile });
});
