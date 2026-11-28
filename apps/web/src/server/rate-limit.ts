import 'server-only';
import { sql } from './db';
import { HttpError } from './http';

/**
 * Fixed-window rate limiter backed by Postgres (no extra infra for a solo founder).
 * Upgrade path: swap for Upstash/Redis by keeping this signature.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<{ remaining: number }> {
  const windowStart = new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const [row] = await sql<{ count: number }[]>`
    insert into rate_limits (key, window_start, count) values (${key}, ${windowStart}, 1)
    on conflict (key, window_start) do update set count = rate_limits.count + 1
    returning count`;
  if (row.count > limit) {
    throw new HttpError(429, 'rate_limited', 'Too many requests — slow down a little', { retryAfterSeconds: windowSeconds });
  }
  // opportunistic cleanup of old windows (~1% of calls)
  if (Math.random() < 0.01) void sql`delete from rate_limits where window_start < now() - interval '2 days'`.catch(() => {});
  return { remaining: limit - row.count };
}

/** Count within a rolling day without incrementing (for quotas shown in UI). */
export async function dailyCount(table: 'export_jobs' | 'ai_usage', userId: string): Promise<number> {
  const rows =
    table === 'export_jobs'
      ? await sql<{ n: number }[]>`select count(*)::int as n from export_jobs where user_id = ${userId} and created_at > now() - interval '1 day'`
      : await sql<{ n: number }[]>`select count(*)::int as n from ai_usage where user_id = ${userId} and created_at > now() - interval '1 day'`;
  return rows[0]?.n ?? 0;
}
