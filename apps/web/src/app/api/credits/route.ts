import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { getBalance } from '@/server/credits';

/** The signed-in user's AI credit balance. */
export const GET = withApi(async () => {
  const user = await requireUser();
  return json({ balance: await getBalance(user.id) });
});
