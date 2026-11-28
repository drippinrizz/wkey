import 'server-only';
import { sql } from '@/server/db';
import { kindToTool } from './validation';

/**
 * Admin overview metrics. All times are UTC. Revenue counts orders in `paid`/`fulfilled`
 * (by paid_at, falling back to created_at); refunded orders are excluded and reported separately.
 * Every query returns zeros / empty arrays on an empty database.
 */

const DAY = 86_400_000;
export const REVENUE_STATUSES = ['paid', 'fulfilled'] as const;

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

export interface RevenueWindow {
  revenueCents: number;
  paidOrders: number;
  freeClaims: number;
  refundedCents: number;
  refunds: number;
  aovCents: number;
  signups: number;
}

/** Percent change; null when there is no baseline. */
export function pctChange(current: number, previous: number): number | null {
  if (!previous) return current ? null : 0;
  return (current - previous) / previous;
}

const winArrays = (ws: Window[]) => ({
  keys: ws.map((w) => w.key),
  froms: ws.map((w) => w.from.toISOString()),
  tos: ws.map((w) => w.to.toISOString()),
});

export async function revenueWindows(now = new Date()): Promise<Record<string, RevenueWindow>> {
  const ws = periodWindows(now);
  const { keys, froms, tos } = winArrays(ws);
  const rows = await sql<{ key: string; revenue: string; paid: number; free: number; refunded: string; refunds: number; signups: number }[]>`
    with w as (select * from unnest(${keys}::text[], ${froms}::timestamptz[], ${tos}::timestamptz[]) as w(key, f, t)),
    o as (
      select total_cents, status, coalesce(paid_at, created_at) as at, refunded_at
      from orders where status in ('paid', 'fulfilled', 'refunded') and coalesce(paid_at, created_at) >= ${ws[5].from}
    )
    select w.key,
      coalesce((select sum(total_cents) from o where o.at >= w.f and o.at < w.t and o.status in ('paid','fulfilled')), 0) as revenue,
      (select count(*) from o where o.at >= w.f and o.at < w.t and o.status in ('paid','fulfilled') and o.total_cents > 0)::int as paid,
      (select count(*) from o where o.at >= w.f and o.at < w.t and o.status in ('paid','fulfilled') and o.total_cents = 0)::int as free,
      coalesce((select sum(total_cents) from o where o.status = 'refunded' and coalesce(o.refunded_at, o.at) >= w.f and coalesce(o.refunded_at, o.at) < w.t), 0) as refunded,
      (select count(*) from o where o.status = 'refunded' and coalesce(o.refunded_at, o.at) >= w.f and coalesce(o.refunded_at, o.at) < w.t)::int as refunds,
      (select count(*) from profiles p where p.created_at >= w.f and p.created_at < w.t)::int as signups
    from w`;
  const out: Record<string, RevenueWindow> = {};
  for (const r of rows) {
    const revenueCents = Number(r.revenue);
    out[r.key] = {
      revenueCents,
      paidOrders: r.paid,
      freeClaims: r.free,
      refundedCents: Number(r.refunded),
      refunds: r.refunds,
      aovCents: r.paid ? Math.round(revenueCents / r.paid) : 0,
      signups: r.signups,
    };
  }
  return out;
}

export interface DailyPoint {
  day: string; // YYYY-MM-DD (UTC)
  revenueCents: number;
  orders: number;
  signups: number;
}

export async function dailyRevenue(days = 30): Promise<DailyPoint[]> {
  const rows = await sql<{ day: string; revenue: string; orders: number; signups: number }[]>`
    with d as (
      select generate_series(date_trunc('day', now() at time zone 'utc') - make_interval(days => ${days - 1}), date_trunc('day', now() at time zone 'utc'), interval '1 day')::date as day
    ),
    o as (
      select (coalesce(paid_at, created_at) at time zone 'utc')::date as day, total_cents
      from orders where status in ('paid','fulfilled') and coalesce(paid_at, created_at) >= now() - make_interval(days => ${days + 1})
    ),
    s as (select (created_at at time zone 'utc')::date as day from profiles where created_at >= now() - make_interval(days => ${days + 1}))
    select to_char(d.day, 'YYYY-MM-DD') as day,
      coalesce((select sum(total_cents) from o where o.day = d.day), 0) as revenue,
      (select count(*) from o where o.day = d.day and o.total_cents > 0)::int as orders,
      (select count(*) from s where s.day = d.day)::int as signups
    from d order by d.day`;
  return rows.map((r) => ({ day: r.day, revenueCents: Number(r.revenue), orders: r.orders, signups: r.signups }));
}

export interface TopProduct {
  productId: string;
  name: string;
  slug: string | null;
  units: number;
  revenueCents: number;
}

export async function topProducts(days = 30, limit = 8): Promise<TopProduct[]> {
  const rows = await sql<{ product_id: string; name: string; slug: string | null; units: number; revenue: string }[]>`
    select oi.product_id, coalesce(p.name, max(oi.name)) as name, p.slug, count(*)::int as units, coalesce(sum(oi.total_cents), 0) as revenue
    from order_items oi
    join orders o on o.id = oi.order_id
    left join products p on p.id = oi.product_id
    where o.status in ('paid','fulfilled') and coalesce(o.paid_at, o.created_at) >= now() - make_interval(days => ${days})
    group by oi.product_id, p.name, p.slug
    order by revenue desc, units desc
    limit ${limit}`;
  return rows.map((r) => ({ productId: r.product_id, name: r.name, slug: r.slug, units: r.units, revenueCents: Number(r.revenue) }));
}

/* ------------------------------------------------------------------ funnels */

export interface FunnelStep {
  name: string;
  count: number;
  /** conversion from the previous step (1 for the first step) */
  stepRate: number;
  /** conversion from the first step */
  overallRate: number;
}

export interface Funnel {
  group: string;
  steps: FunnelStep[];
  /** index of the step with the largest absolute drop-off INTO it (null if none) */
  biggestLeak: number | null;
}

export function buildFunnel(group: string, names: string[], counts: number[]): Funnel {
  const first = counts[0] ?? 0;
  const steps = names.map((name, i) => ({
    name,
    count: counts[i] ?? 0,
    stepRate: i === 0 ? 1 : counts[i - 1] ? (counts[i] ?? 0) / counts[i - 1] : 0,
    overallRate: first ? (counts[i] ?? 0) / first : 0,
  }));
  let biggestLeak: number | null = null;
  let worst = 0;
  for (let i = 1; i < steps.length; i++) {
    const lost = steps[i - 1].count - steps[i].count;
    if (lost > worst) {
      worst = lost;
      biggestLeak = i;
    }
  }
  return { group, steps, biggestLeak };
}

/**
 * Ordered funnel over analytics_events. Visitors are identified by user_id, else by anon_id
 * (anon ids that were ever seen together with a user id are stitched to that user, so a visitor
 * who browses anonymously and buys after signing in counts once). Each step must happen at or
 * after the previous step. With `byTool`, the funnel is split by props.tool.
 */
export async function orderedFunnel(steps: string[], opts: { days?: number; byTool?: boolean } = {}): Promise<Funnel[]> {
  const days = opts.days ?? 30;
  if (steps.length < 2) throw new Error('funnel needs 2+ steps');
  const toolExpr = opts.byTool ? sql`coalesce(nullif(e.props->>'tool', ''), 'unknown')` : sql`''`;
  let ctes = sql`
    ids as (
      select anon_id, min(user_id::text) as uid from analytics_events
      where anon_id is not null and user_id is not null and created_at >= now() - make_interval(days => ${days})
      group by anon_id
    ),
    ev as (
      select coalesce(e.user_id::text, ids.uid, e.anon_id) as vid, ${toolExpr} as tool, e.name, e.created_at
      from analytics_events e left join ids on ids.anon_id = e.anon_id
      where e.created_at >= now() - make_interval(days => ${days}) and e.name in ${sql(steps)}
    ),
    s0 as (select vid, tool, min(created_at) as t from ev where name = ${steps[0]} and vid is not null group by vid, tool)`;
  for (let i = 1; i < steps.length; i++) {
    const prev = sql(`s${i - 1}`);
    ctes = sql`${ctes},
    ${sql(`s${i}`)} as (
      select p.vid, p.tool, min(ev.created_at) as t from ${prev} p
      join ev on ev.vid = p.vid and ev.tool = p.tool and ev.name = ${steps[i]} and ev.created_at >= p.t
      group by p.vid, p.tool
    )`;
  }
  let select = sql`count(*)::int as c0`;
  let joins = sql``;
  for (let i = 1; i < steps.length; i++) {
    const s = sql(`s${i}`);
    select = sql`${select}, count(${s}.vid)::int as ${sql(`c${i}`)}`;
    joins = sql`${joins} left join ${s} on ${s}.vid = s0.vid and ${s}.tool = s0.tool`;
  }
  const rows = await sql<Record<string, number | string>[]>`
    with ${ctes}
    select s0.tool, ${select} from s0 ${joins}
    group by s0.tool order by c0 desc`;
  const funnels = rows.map((r) =>
    buildFunnel(
      String(r.tool),
      steps,
      steps.map((_, i) => Number(r[`c${i}`] ?? 0)),
    ),
  );
  if (!opts.byTool && !funnels.length) return [buildFunnel('', steps, steps.map(() => 0))];
  return funnels;
}

export const COMMERCE_FUNNEL = ['view_product', 'add_to_cart', 'begin_checkout', 'purchase'];
export const TOOL_FUNNEL = ['open_tool', 'project_saved', 'export_requested', 'export_succeeded'];

/* ------------------------------------------------------------------ generators + rendering */

export interface ToolUsage {
  tools: string[];
  days: { day: string; byTool: Record<string, number>; total: number }[];
  totals: Record<string, number>;
}

/** Server export jobs per day by tool (project tool, else derived from the template kind). */
export async function generatorUsage(days = 14): Promise<ToolUsage> {
  const rows = await sql<{ day: string; tool: string | null; kind: string | null; n: number }[]>`
    with d as (
      select generate_series(date_trunc('day', now() at time zone 'utc') - make_interval(days => ${days - 1}), date_trunc('day', now() at time zone 'utc'), interval '1 day')::date as day
    )
    select to_char(d.day, 'YYYY-MM-DD') as day, p.tool, t.kind, count(ej.id)::int as n
    from d
    left join export_jobs ej on (ej.created_at at time zone 'utc')::date = d.day
    left join projects p on p.id = ej.project_id
    left join templates t on t.id = ej.template_id
    group by d.day, p.tool, t.kind
    order by d.day`;
  const dayMap = new Map<string, Record<string, number>>();
  const totals: Record<string, number> = {};
  for (const r of rows) {
    if (!dayMap.has(r.day)) dayMap.set(r.day, {});
    if (!r.n) continue;
    const tool = r.tool ?? (r.kind ? kindToTool(r.kind) : 'other');
    const m = dayMap.get(r.day)!;
    m[tool] = (m[tool] ?? 0) + r.n;
    totals[tool] = (totals[tool] ?? 0) + r.n;
  }
  const tools = Object.keys(totals).sort((a, b) => totals[b] - totals[a]);
  return {
    tools,
    totals,
    days: [...dayMap.entries()].map(([day, byTool]) => ({ day, byTool, total: Object.values(byTool).reduce((a, b) => a + b, 0) })),
  };
}

export interface RenderHealth {
  succeeded7d: number;
  failed7d: number;
  successRate7d: number | null;
  failed24h: number;
  total24h: number;
  queued: number;
  running: number;
  stuck: number;
  p50Ms: number | null;
  p95Ms: number | null;
  megapixels7d: number;
  topFailure: { error: string; count: number } | null;
}

export async function renderHealth(): Promise<RenderHealth> {
  const [r] = await sql<{
    s7: number; f7: number; f24: number; t24: number; queued: number; running: number; stuck: number; p50: number | null; p95: number | null; px7: string;
  }[]>`
    select
      count(*) filter (where status = 'succeeded' and created_at >= now() - interval '7 days')::int as s7,
      count(*) filter (where status = 'failed' and created_at >= now() - interval '7 days')::int as f7,
      count(*) filter (where status = 'failed' and created_at >= now() - interval '24 hours')::int as f24,
      count(*) filter (where created_at >= now() - interval '24 hours')::int as t24,
      count(*) filter (where status = 'queued')::int as queued,
      count(*) filter (where status = 'running')::int as running,
      count(*) filter (where status = 'running' and coalesce(started_at, created_at) < now() - interval '10 minutes')::int as stuck,
      percentile_cont(0.5) within group (order by render_ms) filter (where status = 'succeeded' and render_ms is not null and created_at >= now() - interval '7 days') as p50,
      percentile_cont(0.95) within group (order by render_ms) filter (where status = 'succeeded' and render_ms is not null and created_at >= now() - interval '7 days') as p95,
      coalesce(sum(output_pixels) filter (where status = 'succeeded' and created_at >= now() - interval '7 days'), 0) as px7
    from export_jobs`;
  const [top] = await sql<{ error: string; n: number }[]>`
    select coalesce(left(error, 120), 'unknown') as error, count(*)::int as n from export_jobs
    where status = 'failed' and created_at >= now() - interval '7 days'
    group by 1 order by n desc limit 1`;
  const done = r.s7 + r.f7;
  return {
    succeeded7d: r.s7,
    failed7d: r.f7,
    successRate7d: done ? r.s7 / done : null,
    failed24h: r.f24,
    total24h: r.t24,
    queued: r.queued,
    running: r.running,
    stuck: r.stuck,
    p50Ms: r.p50 === null ? null : Math.round(Number(r.p50)),
    p95Ms: r.p95 === null ? null : Math.round(Number(r.p95)),
    megapixels7d: Number(r.px7) / 1e6,
    topFailure: top ? { error: top.error, count: top.n } : null,
  };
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
  unfulfilledPaid: number;
  pendingOld: number;
  failedJobs24h: number;
  draftProducts: number;
  draftTemplates: number;
  marketQueue: number;
  openReports: number;
  payoutRequests: number;
  creatorApplications: number;
}

/** Things the founder should act on (shown as a strip on the overview). */
export async function attention(): Promise<Attention> {
  const [r] = await sql<Attention[]>`
    select
      (select count(*) from orders where status = 'paid' and fulfilled_at is null)::int as "unfulfilledPaid",
      (select count(*) from orders where status = 'pending' and created_at < now() - interval '1 day' and created_at > now() - interval '7 days')::int as "pendingOld",
      (select count(*) from export_jobs where status = 'failed' and created_at >= now() - interval '24 hours')::int as "failedJobs24h",
      (select count(*) from products where status = 'draft' and creator_id is null)::int as "draftProducts",
      (select count(*) from templates where status = 'draft')::int as "draftTemplates",
      (select count(*) from products where review_status = 'pending_review')::int as "marketQueue",
      (select count(*) from product_reports where status = 'open')::int as "openReports",
      (select count(*) from creator_payouts where status = 'requested')::int as "payoutRequests",
      (select count(*) from creator_profiles where status = 'pending')::int as "creatorApplications"`;
  return r;
}
