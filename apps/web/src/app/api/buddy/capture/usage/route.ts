import { z } from 'zod';
import { workerAuthorized } from '@/server/buddy-capture';
import { recordWatch } from '@/server/buddy-plans';
import { json, parseJson, withApi } from '@/server/http';

const receipt=z.object({sessionId:z.uuid(),gameEpoch:z.uuid(),grant:z.uuid(),reader:z.uuid(),
  elapsedMs:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),sampledAt:z.number().int().nonnegative().max(8.64e15)});
export const POST=withApi(async req=>{
  const sample=await parseJson(req,receipt,1024);
  workerAuthorized(sample.sessionId,sample.gameEpoch,req.headers.get('authorization'));
  await recordWatch(sample.sessionId,sample.gameEpoch,sample);
  return json({received:true});
},{crossOrigin:true});
