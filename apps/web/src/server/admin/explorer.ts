import 'server-only';
import { sql } from '@/server/db';

/** Analytics explorer queries (analytics_events + orders). UTC days. */

export interface EventsByDay {
  names: string[];
  totals: Record<string, number>;
  days: { day: string; byName: Record<string, number>; total: number }[];
}

export async function eventsByDay(days = 14, opts: { includeAdmin?: boolean } = {}): Promise<EventsByDay> {
  const rows = await sql<{ day: string; name: string | null; n: number }[]>`
    with d as (
      select generate_series(date_trunc('day', now() at time zone 'utc') - make_interval(days => ${days - 1}), date_trunc('day', now() at time zone 'utc'), interval '1 day')::date as day
    )
    select to_char(d.day, 'YYYY-MM-DD') as day, e.name, count(e.id)::int as n
    from d left join analytics_events e
      on (e.created_at at time zone 'utc')::date = d.day
      ${opts.includeAdmin ? sql`` : sql`and e.name <> 'admin_action'`}
    group by d.day, e.name order by d.day`;
  const map = new Map<string, Record<string, number>>();
  const totals: Record<string, number> = {};
  for (const r of rows) {
    if (!map.has(r.day)) map.set(r.day, {});
    if (!r.name || !r.n) continue;
    map.get(r.day)![r.name] = r.n;
    totals[r.name] = (totals[r.name] ?? 0) + r.n;
  }
  const names = Object.keys(totals).sort((a, b) => totals[b] - totals[a]);
  return { names, totals, days: [...map.entries()].map(([day, byName]) => ({ day, byName, total: Object.values(byName).reduce((a, b) => a + b, 0) })) };
}

export interface PathRow {
  path: string;
  views: number;
  visitors: number;
}

export async function topPaths(days = 14, limit = 20): Promise<PathRow[]> {
  const rows = await sql<{ path: string; views: number; visitors: number }[]>`
    select path, count(*)::int as views, count(distinct coalesce(user_id::text, anon_id))::int as visitors
    from analytics_events
    where name = 'page_view' and path is not null and created_at >= now() - make_interval(days => ${days})
    group by path order by views desc limit ${limit}`;
  return rows;
}

/** Last N raw events (debugging what the client actually sends). */
export async function recentEvents(limit = 50, name?: string) {
  return sql<{ id: string; name: string; path: string | null; props: Record<string, unknown>; user_id: string | null; anon_id: string | null; email: string | null; created_at: Date }[]>`
    select e.id::text, e.name, e.path, e.props, e.user_id, e.anon_id, p.email, e.created_at
    from analytics_events e left join profiles p on p.id = e.user_id
    ${name ? sql`where e.name = ${name}` : sql``}
    order by e.id desc limit ${limit}`;
}

export async function eventNames(): Promise<string[]> {
  const rows = await sql<{ name: string }[]>`select distinct name from analytics_events where created_at >= now() - interval '90 days' order by name`;
  return rows.map((r) => r.name);
}
