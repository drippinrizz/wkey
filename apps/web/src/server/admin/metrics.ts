import 'server-only';
import { sql } from '@/server/db';

/**
 * Admin overview metrics since the pivot. Revenue = paid credit packs + paid merch orders.
 * All times are UTC. Every query returns zeros / empty arrays on an empty database.
 */

const DAY = 86_400_000;

export function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export interface Window {
  key: string;
  from: Date;
  to: Date;
}

/** today / 7d / 30d windows and the equally long window right before each. */
export function periodWindows(now = new Date()): Window[] {
  const sod = startOfUtcDay(now);
  const elapsedToday = now.getTime() - sod.getTime();
  return [
    { key: 'today', from: sod, to: now },
    { key: 'today_prev', from: new Date(sod.getTime() - DAY), to: new Date(sod.getTime() - DAY + elapsedToday) },
    { key: 'd7', from: new Date(now.getTime() - 7 * DAY), to: now },
    { key: 'd7_prev', from: new Date(now.getTime() - 14 * DAY), to: new Date(now.getTime() - 7 * DAY) },
    { key: 'd30', from: new Date(now.getTime() - 30 * DAY), to: now },
    { key: 'd30_prev', from: new Date(now.getTime() - 60 * DAY), to: new Date(now.getTime() - 30 * DAY) },
  ];
}

/** Percent change; null when there is no baseline. */
export function pctChange(current: number, previous: number): number | null {
  if (!previous) return current ? null : 0;
  return (current - previous) / previous;
}

export interface RevenueWindow {
  revenueCents: number;
  creditCents: number;
  merchCents: number;
  creditPacks: number;
  signups: number;
}

export async function revenueWindows(now = new Date()): Promise<Record<string, RevenueWindow>> {
  const ws = periodWindows(now);
  const rows = await sql<{ key: string; credit: string; packs: number; merch: string; signups: number }[]>`
    with w as (select * from unnest(
      ${ws.map((w) => w.key)}::text[],
      ${ws.map((w) => w.from.toISOString())}::timestamptz[],
      ${ws.map((w) => w.to.toISOString())}::timestamptz[]
    ) as w(key, f, t))
    select w.key,
      coalesce((select sum(amount_cents) from credit_purchases c where c.status = 'paid' and c.updated_at >= w.f and c.updated_at < w.t), 0) as credit,
      (select count(*) from credit_purchases c where c.status = 'paid' and c.updated_at >= w.f and c.updated_at < w.t)::int as packs,
      coalesce((select sum(subtotal_cents + shipping_cents) from merch_orders m where m.status in ('paid','forwarded') and m.updated_at >= w.f and m.updated_at < w.t), 0) as merch,
      (select count(*) from profiles p where p.created_at >= w.f and p.created_at < w.t)::int as signups
    from w`;
  const out: Record<string, RevenueWindow> = {};
  for (const r of rows) {
    const creditCents = Number(r.credit);
    const merchCents = Number(r.merch);
    out[r.key] = { revenueCents: creditCents + merchCents, creditCents, merchCents, creditPacks: r.packs, signups: r.signups };
  }
  return out;
}

export interface DailyPoint {
  day: string; // YYYY-MM-DD (UTC)
  revenueCents: number;
  signups: number;
  quips: number;
}

export async function dailyPulse(days = 30): Promise<DailyPoint[]> {
  const rows = await sql<{ day: string; revenue: string; signups: number; quips: number }[]>`
    with d as (
      select generate_series(date_trunc('day', now() at time zone 'utc') - make_interval(days => ${days - 1}), date_trunc('day', now() at time zone 'utc'), interval '1 day')::date as day
    )
    select to_char(d.day, 'YYYY-MM-DD') as day,
      coalesce((select sum(amount_cents) from credit_purchases c where c.status = 'paid' and (c.updated_at at time zone 'utc')::date = d.day), 0)
        + coalesce((select sum(subtotal_cents + shipping_cents) from merch_orders m where m.status in ('paid','forwarded') and (m.updated_at at time zone 'utc')::date = d.day), 0) as revenue,
      (select count(*) from profiles p where (p.created_at at time zone 'utc')::date = d.day)::int as signups,
      (select count(*) from ai_usage a where a.feature = 'buddy_quip' and (a.created_at at time zone 'utc')::date = d.day)::int as quips
    from d order by d.day`;
  return rows.map((r) => ({ day: r.day, revenueCents: Number(r.revenue), signups: r.signups, quips: r.quips }));
}

/* ------------------------------------------------------------------ the buddy */

export interface BuddyStats {
  buddies: number;
  enabled: number;
  withChannel: number;
  liveNow: number;
  loaded7d: number;
  quips24h: number;
  quips7d: number;
  talkers7d: number;
}

export async function buddyStats(): Promise<BuddyStats> {
  const [r] = await sql<BuddyStats[]>`
    select
      (select count(*) from browser_sources where kind = 'avatar')::int as "buddies",
      (select count(*) from browser_sources where kind = 'avatar' and enabled)::int as "enabled",
      (select count(*) from browser_sources where kind = 'avatar' and coalesce(config->'buddy'->>'channel', '') <> '')::int as "withChannel",
      (select count(*) from browser_sources where kind = 'avatar' and last_seen_at > now() - interval '3 minutes')::int as "liveNow",
      (select count(*) from browser_sources where kind = 'avatar' and last_seen_at > now() - interval '7 days')::int as "loaded7d",
      (select count(*) from ai_usage where feature = 'buddy_quip' and created_at > now() - interval '24 hours')::int as "quips24h",
      (select count(*) from ai_usage where feature = 'buddy_quip' and created_at > now() - interval '7 days')::int as "quips7d",
      (select count(distinct user_id) from ai_usage where feature = 'buddy_quip' and created_at > now() - interval '7 days')::int as "talkers7d"`;
  return r;
}

/* ------------------------------------------------------------------ AI cost */

export interface AiCost {
  cost7dMicros: number;
  cost30dMicros: number;
  requests7d: number;
  requests30d: number;
  topUsers: { userId: string | null; email: string | null; requests: number; costMicros: number }[];
  byFeature: { feature: string; model: string; requests: number; costMicros: number }[];
}

export async function aiCost(): Promise<AiCost> {
  const [t] = await sql<{ c7: string; c30: string; r7: number; r30: number }[]>`
    select
      coalesce(sum(cost_micros) filter (where created_at >= now() - interval '7 days'), 0) as c7,
      coalesce(sum(cost_micros) filter (where created_at >= now() - interval '30 days'), 0) as c30,
      count(*) filter (where created_at >= now() - interval '7 days')::int as r7,
      count(*) filter (where created_at >= now() - interval '30 days')::int as r30
    from ai_usage`;
  const users = await sql<{ user_id: string | null; email: string | null; n: number; cost: string }[]>`
    select a.user_id, p.email, count(*)::int as n, coalesce(sum(a.cost_micros), 0) as cost
    from ai_usage a left join profiles p on p.id = a.user_id
    where a.created_at >= now() - interval '30 days'
    group by a.user_id, p.email order by cost desc limit 5`;
  const feats = await sql<{ feature: string; model: string; n: number; cost: string }[]>`
    select feature, model, count(*)::int as n, coalesce(sum(cost_micros), 0) as cost
    from ai_usage where created_at >= now() - interval '30 days'
    group by feature, model order by cost desc limit 10`;
  return {
    cost7dMicros: Number(t.c7),
    cost30dMicros: Number(t.c30),
    requests7d: t.r7,
    requests30d: t.r30,
    topUsers: users.map((u) => ({ userId: u.user_id, email: u.email, requests: u.n, costMicros: Number(u.cost) })),
    byFeature: feats.map((f) => ({ feature: f.feature, model: f.model, requests: f.n, costMicros: Number(f.cost) })),
  };
}

/* ------------------------------------------------------------------ attention items */

export interface Attention {
  webhookErrors24h: number;
  merchPendingOld: number;
}

/** Things the founder should act on. */
export async function attention(): Promise<Attention> {
  const [r] = await sql<Attention[]>`
    select
      (select count(*) from payment_events where error is not null and processed_at is null and created_at > now() - interval '24 hours')::int as "webhookErrors24h",
      (select count(*) from merch_orders where status = 'paid' and woo_order_id is null and created_at < now() - interval '1 hour')::int as "merchPendingOld"`;
  return r;
}
