import { z } from 'zod';
import { requireUser } from '@/server/auth';
import { getBuddy } from '@/server/buddy';
import { recentMemories, recallMemories } from '@/server/buddy-memory';
import { sql } from '@/server/db';
import { HttpError, json, notFound, parseJson, withApi } from '@/server/http';
import { buddyAccess } from '@/server/buddy-plans';
import { rateLimit } from '@/server/rate-limit';

async function ownedBuddy() {
  const user = await requireUser();
  const buddy = await getBuddy(user.id);
  if (!buddy) throw notFound('Buddy');
  return {buddy,user};
}

export const GET = withApi(async (req) => {
  const {buddy,user} = await ownedBuddy();
  if (!(await buddyAccess(user.id)).memories) throw new HttpError(403,'memory_plan','Memories are included with Cohost.');
  const query = new URL(req.url).searchParams.get('q')?.trim();
  if (query) await rateLimit('memory-search:'+buddy.id, 40, 60);
  const memories = query ? await recallMemories(buddy.id, query) : await recentMemories(buddy.id);
  return json({ memories }, { headers:{ 'Cache-Control':'private, no-store' } });
});

export const DELETE = withApi(async (req) => {
  const {buddy} = await ownedBuddy();
  const { id } = await parseJson(req, z.object({id:z.uuid()}), 256);
  await sql`delete from buddy_memories where id=${id} and source_id=${buddy.id}`;
  return json({ deleted:true });
});
