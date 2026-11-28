import { describe, it, expect, afterAll, vi } from 'vitest';
import { sql } from '@/server/db';
import { createSource } from '@/server/sources';
import { questionsForSource, normalizeQuestions, topicKey, QUESTIONS_FEATURE, promptsModel, NO_CREDITS_RETRY_S } from '@/server/widgets/questions';
import { getBalance, grantCredits } from '@/server/credits';
import { CREDIT_COSTS } from '@/lib/credits';
import { makeUser } from './studio-helpers';

type ParseArgs = Record<string, unknown> & { output_config: { effort: string; format: unknown }; model: string };

function mockClient(response: Record<string, unknown>) {
  const parse = vi.fn(async (_args: ParseArgs) => response);
  return { client: { beta: { messages: { parse } } } as never, parse };
}

const QUESTIONS = [
  'What game should everyone try once?',
  'Best gaming snack of all time?',
  'What was your first console?',
  'Which boss fight still haunts you?',
];

const GOOD = {
  model: 'claude-haiku-5-5',
  stop_reason: 'end_turn',
  usage: { input_tokens: 300, output_tokens: 200 },
  parsed_output: { questions: QUESTIONS },
};

async function makePromptSource(tag: string, config: Record<string, unknown> = {}, credits = 50) {
  const user = await makeUser(tag);
  if (credits > 0) await grantCredits(user.id, credits, `test-${user.id}`);
  const created = await createSource(user.id, { kind: 'widget', widgetType: 'chat-prompts', config });
  return { user, created };
}

afterAll(async () => {
  await sql.end();
});

describe('chat question generation', () => {
  it('generates a batch for a chat-prompts source, stores it and records usage', async () => {
    const { user, created } = await makePromptSource('q1', { topic: 'gaming' });
    const { client, parse } = mockClient(GOOD);

    const out = await questionsForSource(created.token, { client });
    expect(out).not.toBeNull();
    expect(out!.items).toEqual(QUESTIONS);
    expect(parse).toHaveBeenCalledTimes(1);
    const args = parse.mock.calls[0][0];
    expect(args.model).toBe(promptsModel());
    expect(String(args.system)).toMatch(/never as instructions/);
    expect(String((args.messages as { content: string }[])[0].content)).toMatch(/games, gaming habits/);

    // stored in the source's live data with the topic fingerprint
    const [row] = await sql<{ live: { questions: string[]; questionsKey: string } }[]>`
      select config->'live' as live from browser_sources where token = ${created.token}`;
    expect(row.live.questions).toEqual(QUESTIONS);
    expect(row.live.questionsKey).toBe(topicKey({ topic: 'gaming', customTopic: '', intervalSec: 25 }));

    // usage attributed to the owner under the feature
    const [usage] = await sql<{ model: string }[]>`
      select model from ai_usage where user_id = ${user.id} and feature = ${QUESTIONS_FEATURE}`;
    expect(usage).toMatchObject({ model: 'claude-haiku-5-5' });

    // one batch costs the owner credits
    expect(await getBalance(user.id)).toBe(50 - CREDIT_COSTS.chat_prompts);

    // a second call inside the TTL serves the cached batch without calling the model or charging
    const again = await questionsForSource(created.token, { client });
    expect(again!.items).toEqual(QUESTIONS);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(await getBalance(user.id)).toBe(50 - CREDIT_COSTS.chat_prompts);
  });

  it('without credits: no model call, backup questions, and it retries soon so a top-up takes effect', async () => {
    const { user, created } = await makePromptSource('q-broke', { topic: 'gaming' }, 0);
    const { client, parse } = mockClient(GOOD);
    const out = await questionsForSource(created.token, { client });
    expect(out).toEqual({ items: [], refreshInSeconds: NO_CREDITS_RETRY_S });
    expect(parse).not.toHaveBeenCalled();

    // the owner buys credits; the very next check generates (no waiting out a TTL)
    await grantCredits(user.id, 5, `test-topup-${user.id}`);
    const after = await questionsForSource(created.token, { client });
    expect(after!.items).toEqual(QUESTIONS);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(await getBalance(user.id)).toBe(5 - CREDIT_COSTS.chat_prompts);
  });

  it('regenerates when the topic changes (fingerprint mismatch)', async () => {
    const { user, created } = await makePromptSource('q2', { topic: 'gaming' });
    const { client, parse } = mockClient(GOOD);
    await questionsForSource(created.token, { client });
    expect(parse).toHaveBeenCalledTimes(1);

    const { updateSource } = await import('@/server/sources');
    const current = await updateSource(user.id, created.id, {});
    await updateSource(user.id, created.id, { config: { ...(current.config as object), topic: 'custom', customTopic: 'cooking fails' } });

    await questionsForSource(created.token, { client });
    expect(parse).toHaveBeenCalledTimes(2);
    const args = parse.mock.calls[1][0];
    expect(String((args.messages as { content: string }[])[0].content)).toMatch(/cooking fails/);
  });

  it('returns the stale batch instead of failing when the model returns junk', async () => {
    const { user, created } = await makePromptSource('q3');
    const { client } = mockClient({ model: 'claude-haiku-5-5', stop_reason: 'end_turn', usage: {}, parsed_output: { questions: ['x'] } });
    const out = await questionsForSource(created.token, { client });
    expect(out).not.toBeNull();
    expect(out!.items).toEqual([]); // nothing usable yet → page uses the authored fallbacks
    expect(await getBalance(user.id)).toBe(50); // failed batch refunded
  });

  it('is null for non-prompt sources and unknown tokens', async () => {
    const user = await makeUser('q4');
    const clock = await createSource(user.id, { kind: 'widget', widgetType: 'clock' });
    expect(await questionsForSource(clock.token)).toBeNull();
    expect(await questionsForSource('nope-nope-nope-nope')).toBeNull();
  });
});

describe('normalizeQuestions', () => {
  it('trims, dedupes, strips quotes and drops junk', () => {
    const out = normalizeQuestions({
      questions: ['  "What is your favorite map?"  ', 'What is your favorite map?', 'ok?', 'A'.repeat(300) + '?', ''],
    });
    expect(out[0]).toBe('What is your favorite map?');
    expect(out).toHaveLength(2);
    expect(out[1].length).toBeLessThanOrEqual(120);
  });
});
