import 'server-only';
import postgres from 'postgres';
import { serverEnv } from '@/lib/env';

/**
 * Single postgres.js pool per server instance (cached across HMR reloads).
 * `prepare: false` keeps it compatible with Supabase's transaction pooler (Supavisor).
 *
 * Serverless sizing: every Vercel instance gets its own pool, and an instance that is frozen or
 * killed mid-request keeps its pooler connections pinned until the pooler gives up on them. With
 * `max: 5` per instance, a burst of cold instances (e.g. several deploys in a row) starved the
 * transaction pool, so every DB-backed page queued until Vercel's 300 s limit. Keep the per-instance
 * footprint small and recycle connections so a stuck one can't hold a slot indefinitely.
 */
const g = globalThis as unknown as { __wkeySql?: postgres.Sql };
const isProd = process.env.NODE_ENV === 'production';

export const sql: postgres.Sql =
  g.__wkeySql ??
  (g.__wkeySql = postgres(serverEnv().databaseUrl, {
    max: isProd ? 2 : 10,
    prepare: false,
    idle_timeout: isProd ? 10 : 20,
    max_lifetime: 60 * 5,
    connect_timeout: 10,
    onnotice: () => {},
    transform: { undefined: null },
  }));

export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;
