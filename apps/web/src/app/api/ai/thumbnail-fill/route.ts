import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { FillBody, thumbnailFill } from '@/server/studio/ai';

export const maxDuration = 60;

export const POST = withApi(async (req) => {
  const user = await requireUser();
  const body = await parseJson(req, FillBody, 16384);
  const { variants, balance } = await thumbnailFill(user.id, body);
  return json({ variants, balance });
});
