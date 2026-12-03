import 'server-only';
import { sql } from './db';
import { buddyAccess } from './buddy-plans';
import { inworldAudio } from './inworld';
import { HttpError, notFound } from './http';
import { rateLimit } from './rate-limit';
import { BUDDY_PLANS } from '@/lib/buddy/plans';
import { OWNER_DAILY_QUIP_LIMIT } from '@/lib/credits';
import { BuddyConfig } from '@/lib/buddy/schema';

export async function issueVoiceLine(sourceId: string, words: string): Promise<string | undefined> {
  if (!process.env.INWORLD_API_KEY?.trim() || !words.trim()) return;
  const id = crypto.randomUUID();
  // A voice outage must never prevent the buddy's text from appearing.
  try {
    await sql`insert into buddy_voice_playback(source_id,line_id,words) values(${sourceId},${id},${words.slice(0,240)})
      on conflict(source_id) do update set line_id=excluded.line_id, words=excluded.words,
        issued_at=clock_timestamp(), claimed=false, mp3=null`;
    await sql`delete from buddy_voice_playback where issued_at < now()-interval '1 minute'`;
    return id;
  } catch { return undefined; }
}

const headers = {'Content-Type':'audio/mpeg','Cache-Control':'private, no-store','Accept-Ranges':'none',
  'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
const cached = (bytes: Uint8Array) => new Response(new Uint8Array(bytes), {headers});

export async function playVoiceLine(token: string, lineId: string, signal: AbortSignal) {
  const [source] = await sql`select b.id,b.user_id,b.config->'buddy' as buddy,v.words,v.mp3 from browser_sources b
    join buddy_voice_playback v on v.source_id=b.id where b.token=${token} and b.kind='avatar' and b.enabled
    and v.line_id=${lineId} and v.issued_at>clock_timestamp()-interval '12 seconds'`;
  if (!source) throw notFound('Voice line');
  const buddy = BuddyConfig.parse(source.buddy);
  const access = await buddyAccess(source.user_id);
  if (!access.plan || buddy.voiceEnabled===false) throw new HttpError(403,'voice_off','Voice is off.');
  if (source.mp3) return cached(source.mp3);
  const claim = await sql`update buddy_voice_playback set claimed=true, words=null where source_id=${source.id}
    and line_id=${lineId} and claimed=false returning source_id`;
  if (!claim.length) {
    // Another OBS scene may already be streaming this line. Reuse its audio without another provider call.
    for (let n=0; n<12 && !signal.aborted; n++) {
      await new Promise(resolve=>setTimeout(resolve,180));
      const [row]=await sql`select mp3 from buddy_voice_playback where source_id=${source.id} and line_id=${lineId}`;
      if (!row) break;
      if (row.mp3) return cached(row.mp3);
    }
    throw notFound('Voice line');
  }
  await rateLimit('buddy-voice-hour:'+source.user_id,BUDDY_PLANS[access.plan].maxQuips,3600);
  await rateLimit('buddy-voice-day:'+source.user_id,OWNER_DAILY_QUIP_LIMIT,86400);
  const controller = new AbortController();
  const audio=inworldAudio(source.words,buddy,AbortSignal.any([controller.signal,signal,AbortSignal.timeout(10000)]));
  const first=await audio.next();
  const chunks: Buffer[]=[];
  return new Response(new ReadableStream<Uint8Array>({
    start(stream) {
      if (!first.done) { chunks.push(first.value); stream.enqueue(first.value); }
    },
    async pull(stream) {
      try {
        const next=await audio.next();
        if (!next.done) { chunks.push(next.value); stream.enqueue(next.value); return; }
        await sql`update buddy_voice_playback set mp3=${Buffer.concat(chunks)} where source_id=${source.id} and line_id=${lineId}`;
        stream.close();
      } catch { stream.error(new Error('Voice playback interrupted')); }
    },
    async cancel() { controller.abort(); await audio.return(undefined).catch(()=>{}); },
  }), {headers});
}
