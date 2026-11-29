import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rotateBuddyToken } from '@/server/buddy';

/** POST — new OBS URL; the old one dies instantly. */
export const POST = withApi(async () => {
  const user = await requireUser();
  return json(await rotateBuddyToken(user.id));
});
