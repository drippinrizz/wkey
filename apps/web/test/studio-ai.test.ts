import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { sql } from '@/server/db';
import { HttpError } from '@/server/http';
import { serverEnv } from '@/lib/env';
import { thumbnailConcepts, thumbnailFill, FillBody, clearConceptCache, estimateCostMicros, normalizeConcepts, AI_FEATURE, FILL_FEATURE } from '@/server/studio/ai';
import { getBalance, grantCredits } from '@/server/credits';
import { CREDIT_COSTS } from '@/lib/credits';
import { makeUser as makeBareUser } from './studio-helpers';

/** A user with AI credits (AI features are paid). */
async function makeUser(tag: string, credits = 100) {
  const user = await makeBareUser(tag);
  if (credits > 0) await grantCredits(user.id, credits, `test-${user.id}`);
  return user;
}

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

    expect(out.balance).toBe(100 - CREDIT_COSTS.thumbnail_concepts);
    const again = await thumbnailConcepts(user.id, { topic: 'No-hit run of a soulslike final boss', tone: 'dramatic' }, { client });
    expect(again.cached).toBe(true);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(await getBalance(user.id)).toBe(100 - CREDIT_COSTS.thumbnail_concepts); // a repeat is free

    // another user asking the same thing gets their own (charged) run, not someone else's cache
    const other = await makeUser('ai-other');
    const theirs = await thumbnailConcepts(other.id, { topic: 'no-hit run of a soulslike final boss', tone: 'dramatic' }, { client });
    expect(theirs.cached).toBe(false);
    expect(await getBalance(other.id)).toBe(100 - CREDIT_COSTS.thumbnail_concepts);
  });

  it('handles refusals without returning content, and refunds the credits', async () => {
    const user = await makeUser('ai-refuse');
    const { client } = mockClient({ ...GOOD, stop_reason: 'refusal', parsed_output: null, stop_details: { type: 'refusal', category: null } });
    await expect(thumbnailConcepts(user.id, { topic: 'something refused' }, { client })).rejects.toMatchObject({ status: 422, code: 'refused' });
    expect(await getBalance(user.id)).toBe(100);
    const ledger = await sql<{ reason: string }[]>`select reason from credit_ledger where user_id = ${user.id} order by id`;
    expect(ledger.map((l) => l.reason)).toEqual(['grant', 'spend', 'refund']);
  });

  it('is paid: no credits → 402 and the model is never called', async () => {
    const user = await makeUser('ai-broke', 0);
    const { client, parse } = mockClient(GOOD);
    const err = await thumbnailConcepts(user.id, { topic: 'paywall test video' }, { client }).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({ status: 402, code: 'insufficient_credits', details: { needed: CREDIT_COSTS.thumbnail_concepts, balance: 0 } });
    expect(parse).not.toHaveBeenCalled();

    // a balance below the price is not enough either, and is left untouched
    await grantCredits(user.id, CREDIT_COSTS.thumbnail_concepts - 1, `test-low-${user.id}`);
    await expect(thumbnailConcepts(user.id, { topic: 'paywall test video' }, { client })).rejects.toMatchObject({ status: 402 });
    expect(await getBalance(user.id)).toBe(CREDIT_COSTS.thumbnail_concepts - 1);
    expect(parse).not.toHaveBeenCalled();
  });

  it('is unavailable (501) without an API key', async () => {
    if (serverEnv().anthropicApiKey) return; // configured environment: covered by the mocked tests
    const user = await makeUser('ai-501');
    await expect(thumbnailConcepts(user.id, { topic: 'anything at all' })).rejects.toMatchObject({ status: 501 });
  });

  it('generates full-template variants, records usage and caches', async () => {
    const user = await makeUser('ai-fill');
    const fields = [
      { key: 'title', label: 'Headline', type: 'text' as const, maxLength: 20 },
      { key: 'bg', label: 'Background color', type: 'color' as const },
      { key: 'mode', label: 'Layout', type: 'select' as const, options: [{ value: 'left', label: 'Face left' }, { value: 'right', label: 'Face right' }] },
    ];
    const { client, parse } = mockClient({
      ...GOOD,
      parsed_output: {
        variants: [
          { hook: 'Can it survive?', values: [{ key: 'title', value: 'ONE LIFE LEFT TO SAVE THE WHOLE RUN' }, { key: 'bg', value: '#101820' }, { key: 'mode', value: 'Face right' }, { key: 'hacker', value: 'x' }] },
          { hook: 'Zero mistakes.', values: [{ key: 'title', value: 'NO HIT' }, { key: 'bg', value: 'red' }, { key: 'mode', value: 'nope' }] },
          { hook: 'empty', values: [{ key: 'unknown', value: 'x' }] },
        ],
      },
    });
    const out = await thumbnailFill(user.id, { topic: 'no-hit soulslike final boss', fields }, { client });
    expect(parse).toHaveBeenCalledTimes(1);
    const args = parse.mock.calls[0][0];
    expect(args.output_config.effort).toBe('low');
    expect(String(args.system)).toMatch(/Never invent statistics/);
    const prompt = JSON.stringify(args.messages);
    expect(prompt).toContain('title (text; label \\"Headline\\"; max 20 characters)');
    expect(prompt).toContain('\\"left\\" (Face left)');

    expect(out.variants).toHaveLength(2); // variant with no known fields dropped
    expect(out.variants[0].values).toEqual({ title: 'ONE LIFE LEFT TO', bg: '#101820', mode: 'right' }); // label → option value, unknown key dropped, text fitted
    expect(out.variants[1].values).toEqual({ title: 'NO HIT' }); // bad hex + bad option dropped

    const [usage] = await sql<{ input_tokens: number }[]>`select input_tokens from ai_usage where user_id = ${user.id} and feature = ${FILL_FEATURE}`;
    expect(usage.input_tokens).toBe(400);
    expect(out.balance).toBe(100 - CREDIT_COSTS.thumbnail_fill);
    const again = await thumbnailFill(user.id, { topic: 'No-hit soulslike final boss', fields }, { client });
    expect(again.cached).toBe(true);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(await getBalance(user.id)).toBe(100 - CREDIT_COSTS.thumbnail_fill);
  });

  it('full generation is paid, and refunds when the AI returns nothing usable', async () => {
    const fields = [{ key: 'title', label: 'Title', type: 'text' as const }];
    const broke = await makeUser('ai-fill-broke', 0);
    const { client: c1, parse: p1 } = mockClient(GOOD);
    await expect(thumbnailFill(broke.id, { topic: 'paywall test video', fields }, { client: c1 })).rejects.toMatchObject({ status: 402, code: 'insufficient_credits' });
    expect(p1).not.toHaveBeenCalled();

    const user = await makeUser('ai-fill-junk');
    const { client } = mockClient({ ...GOOD, parsed_output: { variants: [{ hook: 'x', values: [{ key: 'nope', value: 'x' }] }] } });
    await expect(thumbnailFill(user.id, { topic: 'junk output video', fields }, { client })).rejects.toMatchObject({ status: 502, code: 'bad_output' });
    expect(await getBalance(user.id)).toBe(100);
  });

  it('rejects malformed field briefs', () => {
    expect(FillBody.safeParse({ topic: 'abc video', fields: [{ key: 'bad key', label: 'x', type: 'text' }] }).success).toBe(false);
    expect(FillBody.safeParse({ topic: 'abc video', fields: [{ key: 'photo', label: 'x', type: 'image' }] }).success).toBe(false);
    expect(FillBody.safeParse({ topic: 'abc video', fields: [] }).success).toBe(false);
  });

  it('normalises titles to ≤ 40 chars and caps at 5 concepts', () => {
    const many = { concepts: Array.from({ length: 8 }, (_, i) => ({ title: `Title number ${i} that is quite a lot longer than forty`, hook: 'h', layoutHint: 'l', palette: ['#000000', '#FFFFFF', '#FF0000'] })) };
    const out = normalizeConcepts(many);
    expect(out).toHaveLength(5);
    for (const c of out) expect(c.title.length).toBeLessThanOrEqual(40);
  });
});
