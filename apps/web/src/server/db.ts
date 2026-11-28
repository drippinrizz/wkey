import 'server-only';
import postgres from 'postgres';
import { serverEnv } from '@/lib/env';

/**
 * Single postgres.js pool per server instance (cached across HMR reloads).
 * `prepare: false` keeps it compatible with Supabase's transaction pooler (pgbouncer).
 */
const g = globalThis as unknown as { __wkeySql?: postgres.Sql };

export const sql: postgres.Sql =
  g.__wkeySql ??
  (g.__wkeySql = postgres(serverEnv().databaseUrl, {
    max: process.env.NODE_ENV === 'production' ? 5 : 10,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {},
    transform: { undefined: null },
  }));

export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;
