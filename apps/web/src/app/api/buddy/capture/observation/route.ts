import { workerAuthorized, Observation, publishObservation } from '@/server/buddy-capture';
import { json, parseJson, withApi } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
export const POST = withApi(
  async (req) => {
    const msg = await parseJson(req, Observation, 2048);
    workerAuthorized(msg.sessionId, msg.gameEpoch, req.headers.get('Authorization'));
    await rateLimit('buddy:observation:' + msg.sessionId, 120, 60);
    return json(await publishObservation(msg));
  },
  { crossOrigin: true },
);
