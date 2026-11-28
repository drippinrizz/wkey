import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import { sql } from '@/server/db';
import {
  COMMERCE_FUNNEL, TOOL_FUNNEL, aiCost, buildFunnel, dailyRevenue, generatorUsage, orderedFunnel, pctChange, periodWindows, renderHealth, revenueWindows, topProducts,
} from '@/server/admin/metrics';
import { eventsByDay, productConversion, topPaths } from '@/server/admin/explorer';
import { normalizeError } from '@/server/admin/jobs';
import { cleanup, makeProduct, makeUser, tag } from './admin-helpers';

const users: string[] = [];
const products: string[] = [];

afterAll(async () => {
  await cleanup({ users, products });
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

  it('flags the biggest absolute leak in a funnel', () => {
    const f = buildFunnel('', ['a', 'b', 'c', 'd'], [100, 30, 20, 15]);
    expect(f.biggestLeak).toBe(1);
    expect(f.steps[1].stepRate).toBeCloseTo(0.3);
    expect(f.steps[3].overallRate).toBeCloseTo(0.15);
    expect(buildFunnel('', ['a', 'b'], [0, 0]).biggestLeak).toBeNull();
  });

  it('normalizes export errors for grouping', () => {
    expect(normalizeError('render timeout after 30123ms')).toBe(normalizeError('render timeout after 512ms'));
    expect(normalizeError('image decode failed: asset://3f1c2a9e-0000-4000-8000-000000000001')).toContain('<id>');
    expect(normalizeError(null)).toBe('unknown error');
  });
});

describe('admin metrics — queries', () => {
  let u1: { id: string; email: string };
  let product: { id: string; slug: string };

  beforeAll(async () => {
    u1 = await makeUser();
    users.push(u1.id);
    product = await makeProduct({ priceCents: 2500 });
    products.push(product.id);
  });

  it('revenue windows count paid/fulfilled, separate free claims and refunds', async () => {
    const before = await revenueWindows();
    const mk = (status: string, total: number) => sql`
      insert into orders (user_id, email, status, provider, subtotal_cents, total_cents, paid_at, refunded_at)
      values (${u1.id}, ${u1.email}, ${status}, ${total ? 'stripe' : 'free'}, ${total}, ${total}, now() - interval '1 minute', ${status === 'refunded' ? new Date() : null})`;
    await mk('fulfilled', 2500);
    await mk('paid', 1500);
    await mk('fulfilled', 0);
    await mk('refunded', 900);
    await mk('pending', 7000);
    const after = await revenueWindows();
    expect(after.d7.revenueCents - before.d7.revenueCents).toBe(4000);
    expect(after.d7.paidOrders - before.d7.paidOrders).toBe(2);
    expect(after.d7.freeClaims - before.d7.freeClaims).toBe(1);
    expect(after.d7.refundedCents - before.d7.refundedCents).toBe(900);
    expect(after.d30.revenueCents - before.d30.revenueCents).toBe(4000);
    expect(after.d7.signups - before.d7.signups).toBeGreaterThanOrEqual(0);
  });

  it('daily revenue has one point per day and handles empty days', async () => {
    const days = await dailyRevenue(30);
    expect(days).toHaveLength(30);
    expect(days.at(-1)!.day).toBe(new Date().toISOString().slice(0, 10));
    expect(days.every((d) => d.revenueCents >= 0)).toBe(true);
  });

  it('ordered commerce funnel stitches anon → user and requires step order', async () => {
    const before = (await orderedFunnel(COMMERCE_FUNNEL, { days: 1 }))[0].steps.map((s) => s.count);
    const t = tag();
    const at = (min: number) => new Date(Date.now() - (60 - min) * 60000);
    const ev = (name: string, min: number, user: string | null, anon: string | null) =>
      sql`insert into analytics_events (user_id, anon_id, name, props, created_at) values (${user}, ${anon}, ${name}, ${sql.json({ productId: product.id })}, ${at(min)})`;
    // A: anonymous browse, then signs in and buys (purchase carries only user_id)
    await ev('view_product', 1, null, `a-${t}`);
    await ev('add_to_cart', 2, null, `a-${t}`);
    await ev('begin_checkout', 3, u1.id, `a-${t}`);
    await ev('purchase', 4, u1.id, null);
    // B: view + cart only
    await ev('view_product', 1, null, `b-${t}`);
    await ev('add_to_cart', 2, null, `b-${t}`);
    // C: cart BEFORE view → only the view counts
    await ev('add_to_cart', 1, null, `c-${t}`);
    await ev('view_product', 2, null, `c-${t}`);
    const after = (await orderedFunnel(COMMERCE_FUNNEL, { days: 1 }))[0].steps.map((s) => s.count);
    expect(after.map((n, i) => n - before[i])).toEqual([3, 2, 1, 1]);
  });

  it('tool funnel is split by props.tool', async () => {
    const tool = `tool-${tag()}`;
    const ev = (name: string, min: number, anon: string) =>
      sql`insert into analytics_events (anon_id, name, props, created_at) values (${anon}, ${name}, ${sql.json({ tool })}, ${new Date(Date.now() - (30 - min) * 60000)})`;
    for (const [i, steps] of [[4], [2], [1]].entries()) {
      const anon = `t-${tool}-${i}`;
      for (let s = 0; s < steps[0]; s++) await ev(TOOL_FUNNEL[s], s, anon);
    }
    const funnels = await orderedFunnel(TOOL_FUNNEL, { days: 1, byTool: true });
    const f = funnels.find((x) => x.group === tool)!;
    expect(f.steps.map((s) => s.count)).toEqual([3, 2, 1, 1]);
    await sql`delete from analytics_events where props->>'tool' = ${tool}`;
  });

  it('top products, conversion, explorer, rendering and AI queries run', async () => {
    const [o] = await sql<{ id: string }[]>`insert into orders (user_id, status, provider, subtotal_cents, total_cents, paid_at) values (${u1.id}, 'fulfilled', 'stripe', 2500, 2500, now()) returning id`;
    await sql`insert into order_items (order_id, product_id, name, unit_price_cents, total_cents) values (${o.id}, ${product.id}, 'x', 2500, 2500)`;
    const top = await topProducts(30, 500);
    expect(top.find((p) => p.productId === product.id)?.revenueCents).toBeGreaterThanOrEqual(2500);
    const conv = await productConversion(1);
    const row = conv.find((c) => c.productId === product.id)!;
    expect(row.orders).toBeGreaterThanOrEqual(1);
    expect(row.visitors).toBeGreaterThanOrEqual(3);
    expect((await eventsByDay(7)).days).toHaveLength(7);
    expect(Array.isArray(await topPaths(7))).toBe(true);
    const h = await renderHealth();
    expect(h.successRate7d === null || (h.successRate7d >= 0 && h.successRate7d <= 1)).toBe(true);
    const ai = await aiCost();
    expect(ai.cost30dMicros).toBeGreaterThanOrEqual(ai.cost7dMicros);
    expect((await generatorUsage(14)).days).toHaveLength(14);
  });
});
