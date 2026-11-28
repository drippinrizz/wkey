import type postgres from 'postgres';

type Sql = postgres.Sql;

export interface FreshPoolOptions {
  /** If the database hasn't been touched for this long, the next query gets a brand-new pool. */
  idleResetMs: number;
  /** Grace for anything still running on the old pool before its sockets are closed. */
  drainSeconds: number;
  log?: (msg: string) => void;
}

/**
 * A postgres.js `sql` that never reuses connections across an idle gap.
 *
 * On Vercel Fluid compute an instance is paused between requests while still holding open
 * sockets to Supabase's pooler. While it is paused the network path drops those sockets, and
 * postgres.js's own `idle_timeout` can't close them because timers don't run while paused. When
 * the instance wakes, the next query is written into a dead socket and waits forever, so every
 * DB-backed page hangs until Vercel kills it at 300s (504 FUNCTION_INVOCATION_TIMEOUT).
 *
 * Here the clock is checked at the moment a query is created (`sql\`...\``, `sql.begin`, …): after
 * an idle gap longer than `idleResetMs` a fresh pool is created for it and the old pool is ended
 * gracefully. Under steady traffic the pool is reused as normal; a reconnect costs ~0.5s.
 * Queries themselves are returned untouched (no wrapping of then/catch).
 */
export function createFreshAfterIdleSql(factory: () => Sql, opts: FreshPoolOptions): Sql {
  let pool = factory();
  let lastUse = Date.now();

  const current = (): Sql => {
    const now = Date.now();
    if (now - lastUse > opts.idleResetMs) {
      const old = pool;
      pool = factory();
      opts.log?.(`[db] fresh pool after ${Math.round((now - lastUse) / 1000)}s idle`);
      old.end({ timeout: opts.drainSeconds }).catch(() => {});
    }
    lastUse = now;
    return pool;
  };

  return new Proxy(function sql() {} as unknown as Sql, {
    apply(_target, _this, args: unknown[]) {
      return (current() as unknown as (...a: unknown[]) => unknown)(...args);
    },
    get(_target, prop) {
      const p = current();
      const value = (p as unknown as Record<PropertyKey, unknown>)[prop];
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(p) : value;
    },
  });
}
