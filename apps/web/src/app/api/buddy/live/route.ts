import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { HearInput, pushBuddyLive } from '@/server/buddy';

/**
 * POST — owner pushes live context to the buddy: mic transcript lines ("heard") and/or a line to
 * say right now ("say"). The hosted OBS page picks both up on its next poll.
 */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`buddy:live:${user.id}`, 40, 60);
  const input = await parseJson(req, HearInput, 8192);
  return json({ live: await pushBuddyLive(user.id, input) });
});
