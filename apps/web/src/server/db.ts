import 'server-only';
import postgres from 'postgres';
import { serverEnv } from '@/lib/env';
import { createFreshAfterIdleSql } from './db-watchdog';

/**
 * Single postgres.js pool per server instance (cached across HMR reloads).
 * `prepare: false` keeps it compatible with Supabase's transaction pooler (pgbouncer).
 *
 * Keep `max: 5` in production: `max: 1` lets one dead pooler connection freeze a whole
 * Fluid-compute instance (every DB page hung to the 300s timeout on 2026-11-28).
 * After 10s without database use the next query gets a fresh pool: Vercel pauses idle
 * instances, the pooler sockets die while paused, and reusing them hung every page for 300s.
 */
const g = globalThis as unknown as { __wkeySql?: postgres.Sql };

export const sql: postgres.Sql =
  g.__wkeySql ??
  (g.__wkeySql = createFreshAfterIdleSql(
    () =>
      postgres(serverEnv().databaseUrl, {
        max: process.env.NODE_ENV === 'production' ? 5 : 10,
        prepare: false,
        idle_timeout: 20,
        connect_timeout: 10,
        onnotice: () => {},
        transform: { undefined: null },
      }),
    { idleResetMs: 10_000, drainSeconds: 5, log: (m) => console.log(m) },
  ));

export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;
