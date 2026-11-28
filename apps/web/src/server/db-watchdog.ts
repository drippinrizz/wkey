import type postgres from 'postgres';

type Sql = postgres.Sql;

export interface WatchdogOptions {
  /** Reject a query that has not answered after this long. */
  queryTimeoutMs: number;
  /** When the pool is replaced, give the old pool's in-flight queries this long before closing it. */
  drainSeconds: number;
  log?: (msg: string) => void;
}

export class QueryTimeoutError extends Error {
  readonly code = 'QUERY_TIMEOUT';
}

/**
 * A postgres.js `sql` that never waits forever.
 *
 * Through Supabase's transaction pooler a connection can be left half-used (a Vercel function
 * frozen or killed mid-query): the server has the start of a query and waits for the rest, and
 * postgres.js waits for an answer that never comes. Without a timeout every request that lands on
 * that connection hangs until Vercel kills it at 300s (504 FUNCTION_INVOCATION_TIMEOUT).
 *
 * Every awaited query here races a timer. On timeout it rejects with QueryTimeoutError and the
 * instance swaps in a fresh pool, so the next request gets new connections; the old pool drains
 * for `drainSeconds` and is then closed, which also destroys the dead socket.
 *
 * Query fragments (`sql\`...\`` interpolated into another query) are never awaited, so they never
 * start a timer. `sql.begin`, `sql.json`, etc. are forwarded to the current pool unchanged.
 */
export function createWatchedSql(factory: () => Sql, opts: WatchdogOptions): Sql {
  let pool = factory();

  const replacePool = (why: string) => {
    const old = pool;
    pool = factory();
    opts.log?.(`[db] replaced connection pool: ${why}`);
    old.end({ timeout: opts.drainSeconds }).catch(() => {});
  };

  const watch = <T>(q: T): T => {
    const query = q as T & { then?: unknown };
    if (!query || typeof query.then !== 'function') return q;
    const owner = pool;
    const original = (query.then as PromiseLike<unknown>['then']).bind(query);
    let raced: Promise<unknown> | null = null;
    Object.defineProperty(query, 'then', {
      configurable: true,
      writable: true,
      value: (onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) => {
        if (!raced) {
          raced = new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
              reject(new QueryTimeoutError(`database query timed out after ${opts.queryTimeoutMs}ms`));
              if (pool === owner) replacePool(`a query hung for ${opts.queryTimeoutMs}ms`);
            }, opts.queryTimeoutMs);
            original(
              (v) => {
                clearTimeout(timer);
                resolve(v);
              },
              (e) => {
                clearTimeout(timer);
                reject(e);
              },
            );
          });
        }
        return raced.then(onFulfilled, onRejected);
      },
    });
    return q;
  };

  return new Proxy(function watchedSql() {} as unknown as Sql, {
    apply(_target, _this, args: unknown[]) {
      return watch((pool as unknown as (...a: unknown[]) => unknown)(...args));
    },
    get(_target, prop) {
      const value = (pool as unknown as Record<PropertyKey, unknown>)[prop];
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(pool) : value;
    },
  });
}
