/** The buddy server side: ownership, public payload, and the credit-guarded brain. */
import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { grantCredits, getBalance } from '@/server/credits';
import {
  BRAIN_FEATURE,
  buddyQuip,
  ensureBuddy,
  getBuddy,
  getPublicBuddy,
  pushBuddyLive,
  rotateBuddyToken,
  updateBuddy,
} from '@/server/buddy';
import { makeUser } from './studio-helpers';

const users: string[] = [];
afterAll(async () => {
  if (users.length) {
    await sql`delete from analytics_events where user_id in ${sql(users)}`;
    await sql`delete from auth.users where id in ${sql(users)}`;
  }
  await sql.end();
});

async function withBuddy() {
  const user = await makeUser('buddy');
  users.push(user.id);
  const buddy = await ensureBuddy(user.id);
  return { user, buddy };
}

/** Fake Anthropic parse client (same shape server/buddy.ts calls). */
function fakeClient(result: { say?: string; mood?: string } | 'refuse' | 'throw'): NonNullable<Parameters<typeof buddyQuip>[2]> {
  const client = {
    beta: {
      messages: {
        parse: async () => {
          if (result === 'throw') throw new Error('network down');
          if (result === 'refuse') return { stop_reason: 'refusal', parsed_output: null, usage: { input_tokens: 10, output_tokens: 1 }, model: 'test-model' };
          return { stop_reason: 'end_turn', parsed_output: result, usage: { input_tokens: 100, output_tokens: 30 }, model: 'test-model' };
        },
      },
    },
  };
  return { client: client as unknown as NonNullable<NonNullable<Parameters<typeof buddyQuip>[2]>['client']> };
}

describe('buddy ownership', () => {
  it('ensureBuddy is idempotent and the config round-trips', async () => {
    const { user, buddy } = await withBuddy();
    expect(buddy.config.buddyName).toBe('Buddy');
    const again = await ensureBuddy(user.id);
    expect(again.id).toBe(buddy.id);
    expect(again.token).toBe(buddy.token);

    const updated = await updateBuddy(user.id, { config: { ...buddy.config, buddyName: 'Gizmo', personality: 'gremlin', channel: 'MyChan' } });
    expect(updated.config).toMatchObject({ buddyName: 'Gizmo', personality: 'gremlin', channel: 'mychan' });
    expect(updated.name).toBe('Gizmo');
    expect((await getBuddy(user.id))?.config.buddyName).toBe('Gizmo');

    await expect(updateBuddy(user.id, { config: { buddyName: '' } })).rejects.toMatchObject({ status: 400 });
  });

  it('serves the public payload without owner data and hides disabled buddies', async () => {
    const { user, buddy } = await withBuddy();
    const pub = (await getPublicBuddy(buddy.token))!;
    expect(pub.payload.kind).toBe('avatar');
    expect(pub.payload.buddy.buddyName).toBe('Buddy');
    expect(JSON.stringify(pub.payload)).not.toContain(user.id);
    expect(JSON.stringify(pub.payload)).not.toContain(user.email);

    await updateBuddy(user.id, { enabled: false });
    expect(await getPublicBuddy(buddy.token)).toBeNull();
    expect(await getPublicBuddy('not-a-real-token-123')).toBeNull();
  });

  it('rotating the token kills the old URL', async () => {
    const { user, buddy } = await withBuddy();
    const { token } = await rotateBuddyToken(user.id);
    expect(token).not.toBe(buddy.token);
    expect(await getPublicBuddy(buddy.token)).toBeNull();
    expect(await getPublicBuddy(token)).not.toBeNull();
  });

  it('pushBuddyLive stores mic lines (capped) and say-lines with timestamps', async () => {
    const { user, buddy } = await withBuddy();
    await pushBuddyLive(user.id, { heard: ['one', 'two'] });
    const live = await pushBuddyLive(user.id, { heard: ['three', 'four', 'five', 'six', 'seven'], say: 'hello stream' });
    expect(live.heard).toEqual(['two', 'three', 'four', 'five', 'six', 'seven']);
    expect(live.say).toBe('hello stream');
    expect(live.heardAt).toBeTruthy();
    const pub = (await getPublicBuddy(buddy.token))!;
    expect(pub.payload.data.say).toBe('hello stream');
  });
});

describe('the brain', () => {
  const input = { trigger: 'chat' as const, lines: [{ user: 'a', text: 'POG' }, { user: 'b', text: 'that was nuts' }, { user: 'c', text: 'lol' }] };

  it('spends one credit, records usage and returns the normalized quip', async () => {
    const { user, buddy } = await withBuddy();
    await grantCredits(user.id, 10, `test-${buddy.id}`);
    const quip = await buddyQuip(buddy.token, input, fakeClient({ say: 'CHAT. That was film-worthy. #clip', mood: 'hype' }));
    expect(quip).toEqual({ say: 'CHAT. That was film-worthy.', mood: 'hype' });
    expect(await getBalance(user.id)).toBe(9);
    const [usage] = await sql<{ feature: string; model: string }[]>`select feature, model from ai_usage where user_id = ${user.id}`;
    expect(usage).toMatchObject({ feature: BRAIN_FEATURE, model: 'test-model' });
  });

  it('talks as a co-host: sees its own last lines and is told to keep the conversation going', async () => {
    const { user, buddy } = await withBuddy();
    await grantCredits(user.id, 10, `test-${buddy.id}`);
    let sent: { system?: string; messages?: { content: string }[] } = {};
    const client = {
      beta: { messages: { parse: async (req: typeof sent) => {
        sent = req;
        return { stop_reason: 'end_turn', parsed_output: { say: 'ok b, defend that take', mood: 'think' }, usage: { input_tokens: 100, output_tokens: 30 }, model: 'test-model' };
      } } },
    };
    await buddyQuip(buddy.token, { ...input, said: ['Pineapple on pizza is a crime.'] },
      { client: client as unknown as NonNullable<NonNullable<Parameters<typeof buddyQuip>[2]>['client']> });
    const user0 = JSON.stringify(sent.messages);
    expect(user0).toContain('Pineapple on pizza is a crime.');
    expect(user0).toContain('Jump into the conversation');
    expect(sent.system).toContain('co-host');
    expect(sent.system).not.toContain('React with ONE line');
  });

  it('enforces the per-source pace claim (second immediate ask gets 429)', async () => {
    const { user, buddy } = await withBuddy();
    await grantCredits(user.id, 10, `test-${buddy.id}`);
    await buddyQuip(buddy.token, input, fakeClient({ say: 'first', mood: 'happy' }));
    await expect(buddyQuip(buddy.token, input, fakeClient({ say: 'second', mood: 'happy' }))).rejects.toMatchObject({ status: 429 });
    expect(await getBalance(user.id)).toBe(9); // the refused ask spent nothing
  });

  it('refuses without credits (402) and refunds on refusal or failure', async () => {
    const { user, buddy } = await withBuddy();
    await expect(buddyQuip(buddy.token, input, fakeClient({ say: 'x', mood: 'happy' }))).rejects.toMatchObject({ status: 402 });

    await grantCredits(user.id, 5, `test-${buddy.id}`);
    await expect(buddyQuip(buddy.token, input, fakeClient('refuse'))).rejects.toMatchObject({ status: 502 });
    expect(await getBalance(user.id)).toBe(5); // refunded

    await sql`update browser_sources set config = config #- '{live,brainAt}' where token = ${buddy.token}`;
    await expect(buddyQuip(buddy.token, input, fakeClient('throw'))).rejects.toThrow('network down');
    expect(await getBalance(user.id)).toBe(5); // refunded
  });

  it('respects brain=off and unknown tokens', async () => {
    const { user, buddy } = await withBuddy();
    await updateBuddy(user.id, { config: { ...buddy.config, brain: false } });
    await expect(buddyQuip(buddy.token, input, fakeClient({ say: 'x', mood: 'happy' }))).rejects.toMatchObject({ status: 409 });
    await expect(buddyQuip('no-such-token-here', input, fakeClient({ say: 'x', mood: 'happy' }))).rejects.toMatchObject({ status: 404 });
  });
});
