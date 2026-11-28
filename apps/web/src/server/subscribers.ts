import 'server-only';
import { sql } from './db';

/**
 * Upsert a subscriber by email (idempotent — a repeat signup is a no-op, not an error).
 * Returns whether this email was newly added. Writes go through the privileged server role;
 * the `subscribers` table is not reachable with the public anon key (see the migration).
 */
export async function addSubscriber(email: string, source: string): Promise<{ created: boolean }> {
  const [row] = await sql<{ created: boolean }[]>`
    insert into subscribers (email, source)
    values (${email}, ${source})
    on conflict (email) do update set email = excluded.email
    returning (xmax = 0) as created`;
  return { created: !!row?.created };
}
