import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { ConceptsBody, thumbnailConcepts } from '@/server/studio/ai';

export const maxDuration = 60;

export const POST = withApi(async (req) => {
  const user = await requireUser();
  const body = await parseJson(req, ConceptsBody, 4096);
  const { concepts, balance } = await thumbnailConcepts(user.id, body);
  return json({ concepts, balance });
});
