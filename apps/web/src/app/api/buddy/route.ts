import { withApi, json, parseJson, notFound } from '@/server/http';
import { requireUser } from '@/server/auth';
import { UpdateBuddyInput, ensureBuddy, getBuddy, updateBuddy } from '@/server/buddy';

/** The signed-in account's buddy. GET → existing (404 if none) · POST → get-or-create · PATCH → update. */

export const GET = withApi(async () => {
  const user = await requireUser();
  const buddy = await getBuddy(user.id);
  if (!buddy) throw notFound('Buddy');
  return json({ buddy });
});

export const POST = withApi(async () => {
  const user = await requireUser();
  return json({ buddy: await ensureBuddy(user.id) });
});

export const PATCH = withApi(async (req) => {
  const user = await requireUser();
  const input = await parseJson(req, UpdateBuddyInput, 16384);
  return json({ buddy: await updateBuddy(user.id, input) });
});
