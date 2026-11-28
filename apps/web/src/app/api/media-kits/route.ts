import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { createKit, listKits } from '@/server/media-kits';

/** GET /api/media-kits — the caller's kits. */
export const GET = withApi(async () => {
  const user = await requireUser();
  return json({ kits: await listKits(user.id) });
});

/** POST /api/media-kits { title? } — new kit prefilled from the Brand Vault (names/handles only, never numbers). */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`kits:create:${user.id}`, 20, 60);
  const input = await parseJson(req, z.object({ title: z.string().trim().min(1).max(80).optional() }).strict(), 4 * 1024);
  const kit = await createKit(user.id, input);
  return json({ kit }, { status: 201 });
});
