import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { sql } from '@/server/db';
import { HttpError } from '@/server/http';
import { serverEnv } from '@/lib/env';
import { thumbnailConcepts, clearConceptCache, estimateCostMicros, normalizeConcepts, AI_FEATURE } from '@/server/studio/ai';
import { makeUser } from './studio-helpers';

type ParseArgs = Record<string, unknown> & { output_config: { effort: string; format: unknown }; max_tokens: number; model: string };

function mockClient(response: Record<string, unknown>) {
  const parse = vi.fn(async (_args: ParseArgs) => response);
  return { client: { beta: { messages: { parse } } } as never, parse };
}

const GOOD = {
  model: 'claude-opus-5-5',
  stop_reason: 'end_turn',
  usage: { input_tokens: 400, output_tokens: 300 },
  parsed_output: {
    concepts: [
      { title: 'I Tried The Hardest Route Without Dying Once Somehow', hook: 'Can a no-hit run survive the final boss?', layoutHint: 'Face left, title right, boss silhouette', palette: ['#0b0b0c', '#F2F2EE', 'lime'] },
      { title: 'NO HIT. NO MERCY.', hook: 'Zero mistakes allowed.', layoutHint: 'Centered title over red flash', palette: ['#1A0000', '#FFFFFF', '#FF3B3B'] },
      { title: 'ONE LIFE LEFT', hook: 'Everything rides on the last attempt.', layoutHint: 'Big heart icon top-right', palette: ['#101820', '#F2AA4C', '#FFFFFF'] },
    ],
  },
};

afterAll(async () => {
  await sql.end();
});

describe('AI thumbnail concepts', () => {
  beforeAll(() => clearConceptCache());

  it('calls the SDK with structured output + low effort, records usage and caches', async () => {
    const user = await makeUser('ai');
    const { client, parse } = mockClient(GOOD);
    const out = await thumbnailConcepts(user.id, { topic: 'no-hit run of a soulslike final boss', tone: 'dramatic' }, { client });
    expect(parse).toHaveBeenCalledTimes(1);
    const args = parse.mock.calls[0][0];
    expect(args.model).toBe(process.env.AI_MODEL || 'claude-opus-5-5');
    expect(args.max_tokens).toBe(1500);
    expect(args.output_config.effort).toBe('low');
    expect(args.output_config.format).toBeTruthy();
    expect(String(args.system)).toMatch(/Never invent statistics/);
    expect(String(args.system)).toMatch(/copyrighted character names/);

    expect(out.concepts).toHaveLength(3);
    expect(out.concepts[0].title.length).toBeLessThanOrEqual(40);
    expect(out.concepts[0].palette).toEqual(['#0B0B0C', '#F2F2EE', '#C6FF3D']); // invalid hex replaced
    const [usage] = await sql<{ model: string; input_tokens: number; output_tokens: number; cost_micros: string }[]>`
      select model, input_tokens, output_tokens, cost_micros from ai_usage where user_id = ${user.id} and feature = ${AI_FEATURE}`;
    expect(usage).toMatchObject({ model: 'claude-opus-5-5', input_tokens: 400, output_tokens: 300 });
    expect(Number(usage.cost_micros)).toBe(estimateCostMicros('claude-opus-5-5', 400, 300));

    const again = await thumbnailConcepts(user.id, { topic: 'No-hit run of a soulslike final boss', tone: 'dramatic' }, { client });
    expect(again.cached).toBe(true);
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it('handles refusals without returning content', async () => {
    const user = await makeUser('ai-refuse');
    const { client } = mockClient({ ...GOOD, stop_reason: 'refusal', parsed_output: null, stop_details: { type: 'refusal', category: null } });
    await expect(thumbnailConcepts(user.id, { topic: 'something refused' }, { client })).rejects.toMatchObject({ status: 422, code: 'refused' });
  });

  it('enforces the per-user daily cap', async () => {
    const user = await makeUser('ai-quota');
    const limit = serverEnv().aiDailyLimit;
    for (let i = 0; i < limit; i++) await sql`insert into ai_usage (user_id, feature, model) values (${user.id}, ${AI_FEATURE}, 'claude-opus-5-5')`;
    const { client, parse } = mockClient(GOOD);
    const err = await thumbnailConcepts(user.id, { topic: 'quota test video' }, { client }).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(429);
    expect(parse).not.toHaveBeenCalled();
  });

  it('is unavailable (501) without an API key', async () => {
    if (serverEnv().anthropicApiKey) return; // configured environment: covered by the mocked tests
    const user = await makeUser('ai-501');
    await expect(thumbnailConcepts(user.id, { topic: 'anything at all' })).rejects.toMatchObject({ status: 501 });
  });

  it('normalises titles to ≤ 40 chars and caps at 5 concepts', () => {
    const many = { concepts: Array.from({ length: 8 }, (_, i) => ({ title: `Title number ${i} that is quite a lot longer than forty`, hook: 'h', layoutHint: 'l', palette: ['#000000', '#FFFFFF', '#FF0000'] })) };
    const out = normalizeConcepts(many);
    expect(out).toHaveLength(5);
    for (const c of out) expect(c.title.length).toBeLessThanOrEqual(40);
  });
});
