import 'server-only';
import postgres from 'postgres';
import { serverEnv } from '@/lib/env';
import { createFreshAfterIdleSql } from './db-watchdog';

/**
 * Supabase's Supavisor pooler in TRANSACTION mode (port 6543) intermittently loses the reply to
 * postgres.js's describe step (Parse/Describe/Flush, used for every parameterized query when
 * `prepare: false`): the client waits forever, Postgres sits at PARSE until its 2-min statement
 * timeout, and the page hangs to Vercel's 300s limit. SESSION mode (port 5432, same host and
 * credentials) passes the protocol through untouched, so connect there instead.
 */
export function sessionModeUrl(url: string): string {
  try {
    const u = new URL(url);
    if (/\.pooler\.supabase\.com$/.test(u.hostname) && u.port === '6543') {
      u.port = '5432';
      return u.toString();
    }
  } catch {
    /* not a URL we recognise: use as-is */
  }
  return url;
}

/**
 * Single postgres.js pool per server instance (cached across HMR reloads).
 *
 * - Session mode holds a database slot per open connection, so keep each instance small (2);
 *   Postgres allows 60 and the fresh-pool-after-idle rule below closes unused ones.
 * - After 10s without database use the next query gets a fresh pool: Vercel pauses idle
 *   instances, sockets die while paused, and reusing them hung every page for 300s.
 * - Don't go to `max: 1`: one stuck connection then freezes the whole instance.
 */
const g = globalThis as unknown as { __wkeySql?: postgres.Sql };

export const sql: postgres.Sql =
  g.__wkeySql ??
  (g.__wkeySql = createFreshAfterIdleSql(
    () =>
      postgres(sessionModeUrl(serverEnv().databaseUrl), {
        // `next build` statically generates many DB pages in one process: give it room
        max: process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build' ? 2 : 10,
        prepare: false,
        // session-mode slots are capped (pool_size): hand idle ones back fast
        idle_timeout: process.env.NODE_ENV === 'production' ? 5 : 20,
        connect_timeout: 10,
        onnotice: () => {},
        transform: { undefined: null },
      }),
    { idleResetMs: 10_000, drainSeconds: 5, log: (m) => console.log(m) },
  ));

export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;
