import { withApi, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { earningsSummary } from '@/server/market/earnings';

export const GET = withApi(async () => {
  const user = await requireUser();
  return json({ earnings: await earningsSummary(user.id) }, { headers: { 'Cache-Control': 'private, no-store' } });
});
