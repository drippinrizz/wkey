import { z } from 'zod';
import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { getBrand } from '@/server/brand';
import { rateLimit } from '@/server/rate-limit';
import { saveBrandVault } from '@/server/studio/brand-kit';

const NO_STORE = { headers: { 'Cache-Control': 'private, no-store' } };

export const GET = withApi(async () => {
  const user = await requireUser();
  return json({ brand: await getBrand(user.id) }, NO_STORE);
});

/** Body: the BrandProfile itself, or `{ brand: BrandProfile }`. */
export const PUT = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`brand:${user.id}`, 30, 60);
  const body = await parseJson(req, z.record(z.string(), z.unknown()), 32 * 1024);
  const input = body.brand && typeof body.brand === 'object' ? body.brand : body;
  return json({ brand: await saveBrandVault(user.id, input) });
});
