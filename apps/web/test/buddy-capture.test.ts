import { afterAll, describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { voiceDetector } from '@/lib/buddy/capture';
import { isSpokenAddress } from '@/lib/buddy/reactions';
import { control, publishObservation } from '@/server/buddy-capture';
import { ensureBuddy, rotateBuddyToken, updateBuddy } from '@/server/buddy';
import { getBalance, grantCredits } from '@/server/credits';
import { sql } from '@/server/db';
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
    const combat = (age: number) => {
      const msg = observation(id, epoch, Date.now() - age);
      return { ...msg, observation: { ...msg.observation, analysis: 'cct-screen' as const,
        outcome: { result: 'win' as const, scope: 'round' as const } } };
    };
    expect((await publishObservation(combat(8000))).published).toBe(true);
    expect((await publishObservation(combat(22000))).published).toBe(false);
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
    const req = moment(id),
      pending = route(req);
    await vi.waitFor(() => expect(resolve).toBeDefined());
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
