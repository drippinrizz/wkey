import { afterAll, afterEach, expect, it, vi } from 'vitest';
import { sql } from '@/server/db';
import { ensureBuddy, getPublicBuddy, pushBuddyLive, rotateBuddyToken, updateBuddy } from '@/server/buddy';
import { playVoiceLine } from '@/server/buddy-voice';
import { inworldAudio } from '@/server/inworld';
import { BuddyConfig } from '@/lib/buddy/schema';
import { startBuddyCheckout } from '@/server/commerce/buddy-subscriptions';
import { makeUser } from './studio-helpers';

const users:string[]=[];
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
afterAll(async()=>{
  if(users.length) await sql`delete from auth.users where id in ${sql(users)}`;
  await sql.end();
});

async function setup(paid=true) {
  vi.stubEnv('INWORLD_API_KEY','local-test-only');
  const user=await makeUser('buddy-voice');
  users.push(user.id);
  if(paid) await startBuddyCheckout(user,'chat-react');
  const buddy=await ensureBuddy(user.id);
  await updateBuddy(user.id,{config:{...buddy.config,look:{...buddy.config.look,body:'paperbag'},personality:'deadpan'}});
  return {user,buddy};
}
const play=(token:string,id:string)=>playVoiceLine(token,id,new AbortController().signal);

it('keeps the sergeant voice when a legacy Burnt Toast changes personality', async () => {
  vi.stubEnv('INWORLD_API_KEY', 'local-test-only');
  const fetcher = vi.fn().mockImplementation(async () => Response.json({result:{audioContent:'SUQz'}}));
  vi.stubGlobal('fetch', fetcher);
  for (const personality of ['hype', 'deadpan']) {
    const buddy = BuddyConfig.parse({look:{body:'burnt-toast'}, personality});
    await Array.fromAsync(inworldAudio('Eyes up, rookie.', buddy, new AbortController().signal));
  }
  const requests = fetcher.mock.calls.map(([, init]) => JSON.parse(init.body));
  for (const request of requests) {
    expect(request.voiceId).toBe('Calvin');
    expect(request.text).toMatch(/^\[Gravelly veteran sergeant\..*\] Eyes up, rookie\.$/);
  }
  expect(requests[0].text).not.toBe(requests[1].text);
});

it('streams an issued owner line, reuses one synthesis across scenes, and respects mute and token rotation',async()=>{
  const {user,buddy}=await setup();
  const live=await pushBuddyLive(user.id,{say:'That was close.'});
  const id=live.voiceLine!;
  expect((await getPublicBuddy(buddy.token))?.payload.data.voiceLine).toBe(id);
  const fetcher=vi.fn().mockImplementation(async()=>new Response(new ReadableStream({
    start(stream) {
      const encode=(s:string)=>new TextEncoder().encode(s);
      stream.enqueue(encode('{"result":{"audioCon'));
      stream.enqueue(encode('tent":"SUQz"}}\n{"result":{"audioContent":"AQI="}}\n{"result":{}}'));
      stream.close();
    },
  })));
  vi.stubGlobal('fetch',fetcher);
  const outputs=await Promise.all([play(buddy.token,id),play(buddy.token,id)].map(async request=>Buffer.from(await (await request).arrayBuffer())));
  expect(outputs[0]).toEqual(Buffer.from([73,68,51,1,2]));
  expect(outputs[1]).toEqual(outputs[0]);
  expect(fetcher).toHaveBeenCalledTimes(1);
  const body=JSON.parse(fetcher.mock.calls[0][1].body);
  expect(body).toMatchObject({voiceId:'Dennis',modelId:'inworld-tts-2',audioConfig:{audioEncoding:'MP3'}});
  expect(body.text).toContain('That was close.');
  await expect(play(buddy.token,crypto.randomUUID())).rejects.toMatchObject({status:404});
  await updateBuddy(user.id,{config:{...buddy.config,voiceEnabled:false}});
  await expect(play(buddy.token,id)).rejects.toMatchObject({status:403});
  expect((await pushBuddyLive(user.id,{say:'Muted.'})).voiceLine).toBeNull();
  await rotateBuddyToken(user.id);
  await expect(play(buddy.token,id)).rejects.toMatchObject({status:404});
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('keeps captions available on the prepaid path, after expiry, and during a provider outage',async()=>{
  const {user,buddy}=await setup(false);
  expect(await pushBuddyLive(user.id,{say:'Caption only.'})).toMatchObject({say:'Caption only.',voiceLine:null});
  await startBuddyCheckout(user,'chat-react');
  const {voiceLine}=await pushBuddyLive(user.id,{say:'Another line.'});
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(null,{status:503})));
  await expect(play(buddy.token,voiceLine!)).rejects.toMatchObject({status:503});
  expect((await getPublicBuddy(buddy.token))?.payload.data.say).toBe('Another line.');
  await sql`update buddy_voice_playback set issued_at=now()-interval '1 minute' where source_id=${buddy.id}`;
  await expect(play(buddy.token,voiceLine!)).rejects.toMatchObject({status:404});
});
