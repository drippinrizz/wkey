import 'server-only';
import postgres from 'postgres';
import { serverEnv } from '@/lib/env';
import { createWatchedSql } from './db-watchdog';

/**
 * Single postgres.js pool per server instance (cached across HMR reloads).
 * `prepare: false` keeps it compatible with Supabase's transaction pooler (pgbouncer).
 *
 * Keep `max: 5` in production: `max: 1` lets one dead pooler connection freeze a whole
 * Fluid-compute instance (every DB page hung to the 300s timeout on 2026-11-28).
 * The watchdog fails any query that hasn't answered in 10s and swaps in a fresh pool, so a
 * half-used connection left behind by a frozen/killed function can't hang requests forever.
 */
const g = globalThis as unknown as { __wkeySql?: postgres.Sql };

export const sql: postgres.Sql =
  g.__wkeySql ??
  (g.__wkeySql = createWatchedSql(
    () =>
      postgres(serverEnv().databaseUrl, {
        max: process.env.NODE_ENV === 'production' ? 5 : 10,
        prepare: false,
        idle_timeout: 20,
        connect_timeout: 10,
        onnotice: () => {},
        transform: { undefined: null },
      }),
    { queryTimeoutMs: 10_000, drainSeconds: 5, log: (m) => console.error(m) },
  ));

export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;
