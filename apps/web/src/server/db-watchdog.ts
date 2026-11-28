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

  const create = (args: unknown[]) => (current() as unknown as (...a: unknown[]) => unknown)(...args);

  return new Proxy(function sql() {} as unknown as Sql, {
    apply(_target, _this, args: unknown[]) {
      return retryOnConnLimit(create(args), () => create(args), opts.log);
    },
    get(_target, prop) {
      const p = current();
      const value = (p as unknown as Record<PropertyKey, unknown>)[prop];
      if (prop === 'begin' && typeof value === 'function') {
        // a refused connection fails before BEGIN, so the callback never ran: safe to retry
        return (...a: unknown[]) => withRetry(() => (current() as unknown as { begin: (...x: unknown[]) => Promise<unknown> }).begin(...a), opts.log);
      }
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(p) : value;
    },
  });
}

/** Supavisor session mode refuses new clients past its pool size; the query never ran. */
export function isConnLimitError(e: unknown): boolean {
  const err = e as { code?: string; message?: string } | null;
  return !!err && (err.code === 'EMAXCONNSESSION' || /max clients reached/i.test(err.message ?? ''));
}

const RETRY_DELAYS_MS = [250, 500, 1000, 2000];

async function withRetry<T>(run: () => PromiseLike<T>, log?: (m: string) => void): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (e) {
      if (!isConnLimitError(e) || attempt >= RETRY_DELAYS_MS.length) throw e;
      log?.(`[db] pooler full, retry ${attempt + 1} in ${RETRY_DELAYS_MS[attempt]}ms`);
      await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
    }
  }
}

/**
 * Make an awaited query retry when the pooler refuses the connection. Only `then` is replaced
 * (catch/finally route through it); a query used as a fragment inside another is never awaited,
 * so it is untouched. The first attempt uses the query as created; retries build a fresh one.
 */
function retryOnConnLimit<T>(query: T, recreate: () => unknown, log?: (m: string) => void): T {
  const q = query as T & { then?: unknown };
  if (!q || typeof q.then !== 'function') return query;
  const originalThen = (q.then as PromiseLike<unknown>['then']).bind(q);
  let result: Promise<unknown> | null = null;
  Object.defineProperty(q, 'then', {
    configurable: true,
    writable: true,
    value: (onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) => {
      let first = true;
      result ??= withRetry(() => {
        if (first) {
          first = false;
          return { then: originalThen } as PromiseLike<unknown>;
        }
        return recreate() as PromiseLike<unknown>;
      }, log);
      return result.then(onFulfilled, onRejected);
    },
  });
  return query;
}
