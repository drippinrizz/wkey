import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { aiCost, buddyStats, dailyPulse, pctChange, periodWindows, revenueWindows } from '@/server/admin/metrics';
import { eventsByDay, topPaths } from '@/server/admin/explorer';
import { cleanup, makeUser } from './admin-helpers';

const users: string[] = [];

afterAll(async () => {
  await cleanup({ users });
  await sql.end();
});

describe('admin metrics — pure helpers', () => {
  it('builds period windows with equally long previous windows', () => {
    const now = new Date('2026-11-28T15:30:00Z');
    const w = Object.fromEntries(periodWindows(now).map((x) => [x.key, x]));
    expect(w.today.from.toISOString()).toBe('2026-11-28T00:00:00.000Z');
    expect(w.today_prev.from.toISOString()).toBe('2026-11-27T00:00:00.000Z');
    expect(w.today_prev.to.toISOString()).toBe('2026-11-27T15:30:00.000Z');
    for (const k of ['d7', 'd30']) expect(w[k].to.getTime() - w[k].from.getTime()).toBe(w[`${k}_prev`].to.getTime() - w[`${k}_prev`].from.getTime());
    expect(w.d7_prev.to.getTime()).toBe(w.d7.from.getTime());
  });

  it('computes percent change with no-baseline handling', () => {
    expect(pctChange(150, 100)).toBeCloseTo(0.5);
    expect(pctChange(50, 100)).toBeCloseTo(-0.5);
    expect(pctChange(10, 0)).toBeNull();
    expect(pctChange(0, 0)).toBe(0);
  });
});

describe('admin metrics — queries', () => {
  it('counts credit revenue and buddy quips', async () => {
    const u = await makeUser();
    users.push(u.id);
    await sql`insert into credit_purchases (user_id, pack, credits, amount_cents, status) values (${u.id}, 'starter', 500, 500, 'paid')`;
    await sql`insert into ai_usage (user_id, feature, model, input_tokens, output_tokens, cost_micros) values (${u.id}, 'buddy_quip', 'test-model', 100, 20, 42)`;

    const rev = await revenueWindows();
    expect(rev.d7.creditCents).toBeGreaterThanOrEqual(500);
    expect(rev.d7.revenueCents).toBeGreaterThanOrEqual(rev.d7.creditCents);

    const pulse = await dailyPulse(7);
    expect(pulse).toHaveLength(7);
    expect(pulse[pulse.length - 1].quips).toBeGreaterThanOrEqual(1);

    const b = await buddyStats();
    expect(b.quips24h).toBeGreaterThanOrEqual(1);

    const ai = await aiCost();
    expect(ai.requests7d).toBeGreaterThanOrEqual(1);
    expect(ai.byFeature.some((f) => f.feature === 'buddy_quip')).toBe(true);
  });

  it('events and paths queries run on any database state', async () => {
    const days = await eventsByDay(3);
    expect(days.days).toHaveLength(3);
    await expect(topPaths(3)).resolves.toBeInstanceOf(Array);
  });
});
