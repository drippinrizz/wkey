import { requireUser } from '@/server/auth';
import { control, Control } from '@/server/buddy-capture';
import { json, parseJson, withApi } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
export const POST = withApi(async (req) => {
  const serverReceivedAt = Date.now();
  const user = await requireUser();
  const cmd = await parseJson(req, Control, 1024);
  await rateLimit('buddy:capture:' + user.id, 90, 60);
  return json({ ...(await control(user.id, cmd)), serverReceivedAt, serverNow: Date.now() });
});
