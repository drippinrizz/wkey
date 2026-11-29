import 'server-only';
import { sql } from '@/server/db';
import { HttpError, notFound } from '@/server/http';

/** Admin customer views since the pivot: profile, credits, buddy, AI usage, merch orders. */

export interface CustomerRow {
  id: string;
  email: string | null;
  displayName: string | null;
  role: string;
  createdAt: Date;
  creditBalance: number;
  spentCents: number;
  hasBuddy: boolean;
  lastPurchaseAt: Date | null;
}

export async function searchCustomers(opts: { q?: string; role?: string; limit?: number } = {}): Promise<CustomerRow[]> {
  const q = opts.q?.trim();
  const like = q ? `%${q.replace(/[%_\\]/g, (m) => '\\' + m)}%` : null;
  const rows = await sql<{ id: string; email: string | null; display_name: string | null; role: string; created_at: Date; balance: number; spent: string; buddy: boolean; last_purchase: Date | null }[]>`
    select p.id, p.email, p.display_name, p.role, p.created_at,
      coalesce((select balance from credit_balances b where b.user_id = p.id), 0)::int as balance,
      coalesce((select sum(amount_cents) from credit_purchases cp where cp.user_id = p.id and cp.status = 'paid'), 0) as spent,
      exists(select 1 from browser_sources s where s.user_id = p.id and s.kind = 'avatar') as buddy,
      (select max(created_at) from credit_purchases cp where cp.user_id = p.id and cp.status = 'paid') as last_purchase
    from profiles p
    where true
      ${like ? sql`and (p.email ilike ${like} or p.display_name ilike ${like} or p.id::text = ${q!})` : sql``}
      ${opts.role ? sql`and p.role = ${opts.role}` : sql``}
    order by spent desc, p.created_at desc
    limit ${Math.min(opts.limit ?? 100, 500)}`;
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    displayName: r.display_name,
    role: r.role,
    createdAt: r.created_at,
    creditBalance: r.balance,
    spentCents: Number(r.spent),
    hasBuddy: r.buddy,
    lastPurchaseAt: r.last_purchase,
  }));
}

export interface CustomerDetail {
  profile: { id: string; email: string | null; displayName: string | null; avatarUrl: string | null; role: string; marketingOptIn: boolean; createdAt: Date; externalIds: Record<string, unknown> };
  credits: { balance: number; purchases: { id: string; pack: string; credits: number; priceCents: number; status: string; createdAt: Date }[] };
  buddy: { name: string; enabled: boolean; channel: string; personality: string; brain: boolean; lastSeenAt: Date | null; createdAt: Date } | null;
  merchOrders: { id: string; status: string; totalCents: number; createdAt: Date }[];
  counts: { aiRequests: number; aiCostMicros: number; quips24h: number };
  spentCents: number;
}

export async function getCustomer(id: string): Promise<CustomerDetail | null> {
  const [p] = await sql<{ id: string; email: string | null; display_name: string | null; avatar_url: string | null; role: string; marketing_opt_in: boolean; created_at: Date; external_ids: Record<string, unknown> }[]>`
    select id, email, display_name, avatar_url, role, marketing_opt_in, created_at, external_ids from profiles where id = ${id}`;
  if (!p) return null;
  const [[bal], purchases, [buddy], merch, [ai]] = await Promise.all([
    sql<{ balance: number }[]>`select balance::int from credit_balances where user_id = ${id}`,
    sql<{ id: string; pack: string; credits: number; price_cents: number; status: string; created_at: Date }[]>`
      select id, pack, credits, amount_cents as price_cents, status, created_at from credit_purchases where user_id = ${id} order by created_at desc limit 50`,
    sql<{ name: string; enabled: boolean; config: unknown; last_seen_at: Date | null; created_at: Date }[]>`
      select name, enabled, config, last_seen_at, created_at from browser_sources where user_id = ${id} and kind = 'avatar' limit 1`,
    // merch checkouts are keyed by email, not account
    sql<{ id: string; status: string; total_cents: number; created_at: Date }[]>`
      select m.id, m.status, (m.subtotal_cents + m.shipping_cents) as total_cents, m.created_at
      from merch_orders m join profiles p on p.id = ${id} and p.email is not null and lower(m.email) = lower(p.email)
      order by m.created_at desc limit 50`.catch(() => []),
    sql<{ ai: number; ai_cost: string; quips: number }[]>`
      select
        (select count(*) from ai_usage where user_id = ${id})::int as ai,
        (select coalesce(sum(cost_micros), 0) from ai_usage where user_id = ${id}) as ai_cost,
        (select count(*) from ai_usage where user_id = ${id} and feature = 'buddy_quip' and created_at > now() - interval '1 day')::int as quips`,
  ]);
  const cfg = (buddy?.config as { buddy?: { channel?: string; personality?: string; brain?: boolean } } | null)?.buddy;
  return {
    profile: { id: p.id, email: p.email, displayName: p.display_name, avatarUrl: p.avatar_url, role: p.role, marketingOptIn: p.marketing_opt_in, createdAt: p.created_at, externalIds: p.external_ids ?? {} },
    credits: {
      balance: bal?.balance ?? 0,
      purchases: purchases.map((x) => ({ id: x.id, pack: x.pack, credits: x.credits, priceCents: x.price_cents, status: x.status, createdAt: x.created_at })),
    },
    buddy: buddy
      ? {
          name: buddy.name,
          enabled: buddy.enabled,
          channel: cfg?.channel ?? '',
          personality: cfg?.personality ?? 'hype',
          brain: cfg?.brain ?? false,
          lastSeenAt: buddy.last_seen_at,
          createdAt: buddy.created_at,
        }
      : null,
    merchOrders: merch.map((m) => ({ id: m.id, status: m.status, totalCents: m.total_cents, createdAt: m.created_at })),
    counts: { aiRequests: ai.ai, aiCostMicros: Number(ai.ai_cost), quips24h: ai.quips },
    spentCents: purchases.filter((x) => x.status === 'paid').reduce((a, x) => a + x.price_cents, 0),
  };
}

/** Set a role (customer / moderator / admin). Admins cannot change their own role (no self-lockout / self-promotion). */
export async function setCustomerRole(actorId: string, userId: string, role: 'admin' | 'moderator' | 'customer'): Promise<{ id: string; role: string }> {
  if (actorId === userId) throw new HttpError(403, 'forbidden', 'You cannot change your own role');
  const [row] = await sql<{ id: string; role: string }[]>`update profiles set role = ${role} where id = ${userId} returning id, role`;
  if (!row) throw notFound('Customer');
  return row;
}
