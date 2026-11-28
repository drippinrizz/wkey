import 'server-only';
import postgres from 'postgres';
import { serverEnv } from '@/lib/env';

/**
 * Single postgres.js pool per server instance (cached across HMR reloads).
 * `prepare: false` keeps it compatible with Supabase's transaction pooler (pgbouncer).
 */
const g = globalThis as unknown as { __wkeySql?: postgres.Sql };

const isProd = process.env.NODE_ENV === 'production';

export const sql: postgres.Sql =
  g.__wkeySql ??
  (g.__wkeySql = postgres(serverEnv().databaseUrl, {
    // Serverless + Supabase's transaction pooler (Supavisor): each warm instance must hold
    // as FEW pooler slots as possible, because a burst of cold instances (e.g. several rapid
    // deploys) can otherwise each open `max` connections and exhaust the pooler — queries then
    // queue and time out at 300s. So: one connection per instance in prod; recycle it on a short
    // lifetime and release it quickly when idle so a stuck/zombie connection frees its slot
    // instead of lingering; fail fast on connect and cap query time so a frozen request can't
    // pin a slot indefinitely.
    max: isProd ? 1 : 10,
    prepare: false,
    idle_timeout: isProd ? 10 : 20,
    max_lifetime: 60 * 5,
    connect_timeout: 10,
    connection: { statement_timeout: 15_000 },
    onnotice: () => {},
    transform: { undefined: null },
  }));

export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;
