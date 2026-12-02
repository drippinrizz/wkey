import { afterAll, describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { voiceDetector } from '@/lib/buddy/capture';
import { isSpokenAddress } from '@/lib/buddy/reactions';
import { laughterMoment } from '@/lib/buddy/memories';
import { control, publishObservation } from '@/server/buddy-capture';
import { topic } from '@/server/buddy-signals';
import type { Signal } from '@/lib/buddy/signals';
import { ensureBuddy, rotateBuddyToken, updateBuddy } from '@/server/buddy';
import { getBalance, grantCredits } from '@/server/credits';
import { sql } from '@/server/db';
import { recentMemories, recallMemories } from '@/server/buddy-memory';
import { getPublicBuddy } from '@/server/buddy';
import { makeUser } from './studio-helpers';
import { POST } from '@/app/api/buddy/capture/moment/route';

const state = vi.hoisted(() => ({ uid: '', provider: vi.fn() }));
vi.mock('@/server/auth', () => ({ requireUser: async () => ({ id: state.uid }) }));
vi.mock('@/server/buddy', async (load) => {
  const mod = await load<typeof import('@/server/buddy')>();
  return {
    ...mod,
    buddyQuip: (token: string, input: Parameters<typeof mod.buddyQuip>[1], deps: object) =>
      mod.buddyQuip(token, input, {
        ...deps,
        client: { beta: { messages: { parse: state.provider } } } as never,
      }),
  };
});
const ids: string[] = [];
it('preserves the line before a laugh burst only when distinct chatters react', () => {
  const line = {at:1000, source:'streamer' as const, text:'My aim is on vacation.'};
  const laugh = {at:2000,source:'twitch' as const,text:'alice: KEKW'};
  expect(laughterMoment([line,laugh,{...laugh,at:2100}],2100)).toBeUndefined();
  expect(laughterMoment([line,laugh,{...laugh,text:'bob: lmao',at:2500}],2500)).toEqual(line);
  expect(laughterMoment([line,laugh,{...laugh,text:'bob: lmao',at:15500}],15500)).toBeUndefined();
});
it('recognizes an unpunctuated spoken question even when the name is misheard', () => {
  expect(isSpokenAddress('but he can you hear me', 'Buddy')).toBe(true);
  expect(isSpokenAddress('what did you see', 'Buddy')).toBe(true);
  expect(isSpokenAddress('pepper what happened', 'Pepper')).toBe(true);
  expect(isSpokenAddress('hey chat can you hear me', 'Buddy')).toBe(false);
  expect(isSpokenAddress('we are heading to the next room', 'Buddy')).toBe(false);
});
afterAll(async () => {
  if (ids.length) await sql`delete from auth.users where id in ${sql(ids)}`;
  await sql.end();
});
async function session() {
  const u = await makeUser('capture');
  ids.push(u.id);
  state.uid = u.id;
  // These capture and prepaid-refund cases exercise an account from before monthly plans.
  await sql`insert into buddy_legacy_access(user_id) values(${u.id})`;
  const b = await ensureBuddy(u.id),
    id = crypto.randomUUID(),
    epoch = crypto.randomUUID();
  await control(u.id, { op: 'start', sessionId: id });
  await control(u.id, {
    op: 'beat',
    sessionId: id,
    game: 'Valorant',
    platform: 'twitch',
    channel: 'capturetest',
    gameEpoch: epoch,
  });
  return { u, b, id, epoch };
}
const observation = (sessionId: string, gameEpoch: string, at = Date.now()) => ({
  sessionId,
  gameEpoch,
  id: crypto.randomUUID(),
  capturedAt: at,
  observation: { kind: 'screen' as const, action: 3, start: 1, end: 1, text: 'CAM detected knock' },
});
function moment(sessionId: string) {
  const end = Date.now();
  return {
    op: 'interpret',
    sessionId,
    moment: {
      id: crypto.randomUUID(),
      end,
      trigger: 'gameplay',
      images: [],
      evidence: [
        { at: end - 13000, source: 'twitch', text: 'KEKW' },
        { at: end - 400, source: 'cam', text: 'CAM detected knock' },
      ],
    },
  };
}
const route = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/buddy/capture/moment', {
      method: 'POST',
      headers: { origin: 'http://localhost', host: 'localhost' },
      body: JSON.stringify(body),
    }),
    {},
  );
const answer = {
  stop_reason: 'end_turn',
  model: 'test-model',
  parsed_output: { say: 'Caught that one.', mood: 'think' },
  usage: { input_tokens: 120, output_tokens: 5 },
};

describe('capture ownership and lifecycle', () => {
  it('asks for clarification on a garbled direct question and refunds the empty model reply', async () => {
    const {u,b,id} = await session();
    await grantCredits(u.id, 1, 'clarify-'+b.id);
    state.provider.mockResolvedValueOnce({...answer,parsed_output:{say:'',mood:'think'}});
    const body=moment(id);
    body.moment.trigger='streamer';
    body.moment.evidence=[{at:body.moment.end,source:'streamer',text:'Buddy what did we call the …'}];
    const {ticket}=await (await route(body)).json();
    expect(ticket).toBeTruthy();
    expect(await (await route({op:'show',sessionId:id,ticket})).json()).toEqual({shown:true});
    expect(await getBalance(u.id)).toBe(1);
    expect((await recentMemories(b.id)).some(m=>m.kind==='exchange')).toBe(false);
  });
  it('recalls shared moments in a later session and sends only this buddy’s history to its personality prompt', async () => {
    const {u,b,id,epoch} = await session();
    await updateBuddy(u.id, {config:{...b.config, personality:'deadpan'}});
    const old = Date.now()-2000;
    const joke = {op:'memory' as const, source:'streamer' as const, sessionId:id, id:crypto.randomUUID(), at:old,
      text:'We call it the toaster curse whenever the last squad wipes us.'};
    await Promise.all([control(u.id,joke),control(u.id,joke)]);
    const event = observation(id,epoch,old);
    await publishObservation({...event, observation:{...event.observation, analysis:'cct-screen', game:'Apex Legends',
      outcome:{result:'win',scope:'match'}, text:'YOU ARE THE CHAMPION'}});
    await control(u.id,{op:'stop',sessionId:id});
    const next = crypto.randomUUID();
    await control(u.id,{op:'start',sessionId:next});
    expect((await recentMemories(b.id)).filter(m=>m.kind==='joke')).toHaveLength(1);
    expect((await recallMemories(b.id,'our last win'))[0].story).toContain('Apex Legends');
    expect((await recallMemories(b.id,'toaster curse',Date.now(),true)).some(m=>m.kind==='joke')).toBe(false);
    expect(await recallMemories(crypto.randomUUID(),'toaster curse')).toHaveLength(0);
    const vector = [1, ...Array(383).fill(1e-32)];
    await sql`update buddy_memories set embedding=${'{'+vector.join(',')+'}'}::real[] where source_id=${b.id} and kind='joke'`;
    vi.stubEnv('BUDDY_MEMORY_ENCODER_URL','http://127.0.0.1:8796/embed');
    const encoder = vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(Response.json(vector));
    try {
      expect((await recallMemories(b.id,'unrelated query tokens'))[0]?.kind).toBe('joke');
    } finally { encoder.mockRestore(); vi.unstubAllEnvs(); }
    expect(JSON.stringify((await getPublicBuddy(b.token))?.payload)).not.toContain('toaster curse');
    await grantCredits(u.id, 2, 'memory-test-'+b.id);
    state.provider.mockResolvedValueOnce(answer);
    const query=moment(next);
    query.moment.trigger='streamer';
    query.moment.evidence=[{at:query.moment.end,source:'streamer',text:'Buddy, what was the toaster curse?'}];
    const response=await (await route(query)).json();
    expect(response.ticket).toBeTruthy();
    const prompt=state.provider.mock.calls.at(-1)![0];
    expect(prompt.system).toContain('bone-dry');
    expect(JSON.stringify(prompt.messages)).toContain('whenever the last squad wipes us');
    expect((await recentMemories(b.id)).some(m=>m.kind==='exchange')).toBe(false);
    await route({op:'show', sessionId:next, ticket:response.ticket});
    expect((await recentMemories(b.id)).some(m=>m.story.includes(answer.parsed_output.say))).toBe(true);
    await updateBuddy(u.id,{config:{...b.config,memory:false}});
    await control(u.id,{...joke,sessionId:next,id:crypto.randomUUID(),text:'I main Wraith in ranked games.'});
    expect((await recentMemories(b.id)).some(m=>m.story.includes('Wraith'))).toBe(false);
  });
  it('fences competing tabs, users, stale media and results from a previous share', async () => {
    const { u, b, id, epoch } = await session();
    await expect(control(u.id, { op: 'start', sessionId: crypto.randomUUID() })).rejects.toMatchObject({
      status: 409,
    });
    await expect(control(crypto.randomUUID(), { op: 'stop', sessionId: id })).rejects.toMatchObject({
      status: 409,
    });
    expect((await publishObservation(observation(id, epoch))).published).toBe(true);
    expect((await publishObservation(observation(id, epoch, Date.now() - 5000))).published).toBe(false);
    const combat = (age: number, scope: 'round' | 'match' = 'round') => {
      const msg = observation(id, epoch, Date.now() - age);
      return { ...msg, observation: { ...msg.observation, analysis: 'cct-screen' as const,
        outcome: { result: 'win' as const, scope } } };
    };
    expect((await publishObservation(combat(8000))).published).toBe(true);
    expect((await publishObservation(combat(22000))).published).toBe(false);
    expect((await publishObservation(combat(60_000, 'match'))).published).toBe(true);
    expect((await publishObservation(combat(91_000, 'match'))).published).toBe(false);
    await control(u.id, {
      op: 'beat',
      sessionId: id,
      game: 'Valorant',
      platform: 'twitch',
      channel: 'capturetest',
      gameEpoch: null,
    });
    await expect(publishObservation(observation(id, epoch))).rejects.toMatchObject({ status: 409 });
    await expect(publishObservation(combat(8000))).rejects.toMatchObject({ status: 409 });
    await expect(publishObservation(combat(60_000, 'match'))).rejects.toMatchObject({ status: 409 });
    await rotateBuddyToken(u.id);
    await expect(
      control(u.id, {
        op: 'beat',
        sessionId: id,
        game: 'Valorant',
        platform: 'twitch',
        channel: 'capturetest',
        gameEpoch: null,
      }),
    ).rejects.toMatchObject({ status: 409 });
    const next = crypto.randomUUID();
    await control(u.id, { op: 'start', sessionId: next });
    await sql`update buddy_capture set expires_at=now()-interval '1 second' where source_id=${b.id}`;
    await expect(
      control(u.id, {
        op: 'beat',
        sessionId: next,
        game: 'Valorant',
        platform: 'twitch',
        channel: 'capturetest',
        gameEpoch: null,
      }),
    ).rejects.toMatchObject({ status: 409 });
    await control(u.id, { op: 'start', sessionId: crypto.randomUUID() });
    await updateBuddy(u.id, { enabled: false });
    expect(await sql`select 1 from buddy_capture where source_id=${b.id}`).toHaveLength(0);
  });
  it('charges once while a slow interpretation coexists with mic and CAM, and displays once on retry', async () => {
    const { u, b, id, epoch } = await session();
    await grantCredits(u.id, 3, 'test-' + b.id);
    let resolve!: (v: unknown) => void;
    state.provider.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    const req = moment(id);
    const thoughts: boolean[] = [];
    const subscription = await sql.listen(topic(b.token), raw => {
      const signal = JSON.parse(raw) as Signal;
      if (signal.source === 'thought' && signal.requestId === req.moment.id) thoughts.push(signal.active);
    });
    const pending = route(req);
    await vi.waitFor(() => expect(resolve).toBeDefined());
    await vi.waitFor(() => expect(thoughts).toEqual([true]));
    expect(await (await route(req)).json()).toEqual({ ticket: null });
    await control(u.id, {
      op: 'mic',
      sessionId: id,
      id: crypto.randomUUID(),
      kind: 'spike',
      capturedAt: Date.now(),
    });
    expect((await publishObservation(observation(id, epoch))).published).toBe(true);
    resolve(answer);
    const { ticket } = await (await pending).json();
    await vi.waitFor(() => expect(thoughts).toEqual([true, false]));
    await subscription.unlisten();
    expect(ticket).toBeTruthy();
    const show = { op: 'show', sessionId: id, ticket };
    expect(await (await route(show)).json()).toEqual({ shown: true });
    expect(await (await route(show)).json()).toEqual({ shown: false });
    expect(await getBalance(u.id)).toBe(2);
    await control(u.id, { op: 'stop', sessionId: id });
    expect((await route(show)).status).toBe(409);
  });
  it('refunds a provider timeout, rejects empty credit, and continues accepting physical cues', async () => {
    const { u, b, id, epoch } = await session();
    expect((await route(moment(id))).status).toBe(402);
    await grantCredits(u.id, 1, 'test-' + b.id);
    await sql`update buddy_capture set last_moment_ms=0 where session_id=${id}`;
    state.provider.mockRejectedValueOnce(new Error('injected timeout'));
    expect((await route(moment(id))).status).toBe(500);
    expect(await getBalance(u.id)).toBe(1);
    expect((await publishObservation(observation(id, epoch))).published).toBe(true);
    await control(u.id, {
      op: 'mic',
      sessionId: id,
      id: crypto.randomUUID(),
      kind: 'speech',
      capturedAt: Date.now(),
    });
  });
});
it('holds the noise floor, rejects short taps, fires once for a sustained yell and bounds conversational traffic', () => {
  const step = voiceDetector(),
    events: string[] = [];
  let at = 0;
  const sample = (db: number, ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      const e = step(db, (at += 20));
      if (e) events.push(e);
    }
  };
  sample(-58, 100);
  sample(-18, 1);
  sample(-58, 20);
  expect(events).toEqual([]);
  sample(-39, 100);
  sample(-13, 90);
  sample(-58, 80);
  expect(events).toEqual(['speech', 'spike']);
  const start = events.length;
  for (let i = 0; i < 100; i++) {
    sample(-38, 15);
    sample(-58, 15);
  }
  expect(events.length - start).toBeLessThanOrEqual(25);
});
