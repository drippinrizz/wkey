import 'server-only';
import { sql } from '@/server/db';
import { HttpError, badRequest, notFound } from '@/server/http';

export interface CustomerRow {
  id: string;
  email: string | null;
  displayName: string | null;
  role: string;
  createdAt: Date;
  orders: number;
  spentCents: number;
  entitlements: number;
  projects: number;
  lastOrderAt: Date | null;
}

export async function searchCustomers(opts: { q?: string; role?: string; limit?: number } = {}): Promise<CustomerRow[]> {
  const q = opts.q?.trim();
  const like = q ? `%${q.replace(/[%_\\]/g, (m) => '\\' + m)}%` : null;
  const rows = await sql<{ id: string; email: string | null; display_name: string | null; role: string; created_at: Date; orders: number; spent: string; ents: number; projects: number; last_order: Date | null }[]>`
    select p.id, p.email, p.display_name, p.role, p.created_at,
      coalesce(o.n, 0)::int as orders, coalesce(o.spent, 0) as spent, o.last_order,
      (select count(*) from entitlements e where e.user_id = p.id and e.revoked_at is null)::int as ents,
      (select count(*) from projects pr where pr.user_id = p.id and pr.deleted_at is null)::int as projects
    from profiles p
    left join lateral (
      select count(*) as n, sum(total_cents) filter (where status in ('paid','fulfilled')) as spent, max(created_at) as last_order
      from orders where user_id = p.id and status in ('paid','fulfilled','refunded')
    ) o on true
    where true
      ${like ? sql`and (p.email ilike ${like} or p.display_name ilike ${like} or p.id::text = ${q!})` : sql``}
      ${opts.role ? sql`and p.role = ${opts.role}` : sql``}
    order by coalesce(o.spent, 0) desc, p.created_at desc
    limit ${Math.min(opts.limit ?? 100, 500)}`;
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    displayName: r.display_name,
    role: r.role,
    createdAt: r.created_at,
    orders: r.orders,
    spentCents: Number(r.spent),
    entitlements: r.ents,
    projects: r.projects,
    lastOrderAt: r.last_order,
  }));
}

export interface CustomerDetail {
  profile: { id: string; email: string | null; displayName: string | null; avatarUrl: string | null; role: string; marketingOptIn: boolean; createdAt: Date; externalIds: Record<string, unknown> };
  orders: { id: string; status: string; provider: string; totalCents: number; items: number; createdAt: Date }[];
  entitlements: { id: string; productId: string; productName: string; productSlug: string; source: string; orderId: string | null; createdAt: Date; revokedAt: Date | null }[];
  counts: { projects: number; exports: number; exportsFailed: number; assets: number; sources: number; mediaKits: number; aiRequests: number; aiCostMicros: number };
  membership: { plan: string; status: string; currentPeriodEnd: Date | null } | null;
  spentCents: number;
}

export async function getCustomer(id: string): Promise<CustomerDetail | null> {
  const [p] = await sql<{ id: string; email: string | null; display_name: string | null; avatar_url: string | null; role: string; marketing_opt_in: boolean; created_at: Date; external_ids: Record<string, unknown> }[]>`
    select id, email, display_name, avatar_url, role, marketing_opt_in, created_at, external_ids from profiles where id = ${id}`;
  if (!p) return null;
  const [orders, ents, [counts], [membership]] = await Promise.all([
    sql<{ id: string; status: string; provider: string; total_cents: number; items: number; created_at: Date }[]>`
      select o.id, o.status, o.provider, o.total_cents, o.created_at, (select count(*) from order_items oi where oi.order_id = o.id)::int as items
      from orders o where o.user_id = ${id} order by o.created_at desc limit 100`,
    sql<{ id: string; product_id: string; name: string; slug: string; source: string; order_id: string | null; created_at: Date; revoked_at: Date | null }[]>`
      select e.id, e.product_id, pr.name, pr.slug, e.source, e.order_id, e.created_at, e.revoked_at
      from entitlements e join products pr on pr.id = e.product_id where e.user_id = ${id} order by e.revoked_at nulls first, e.created_at desc`,
    sql<{ projects: number; exports: number; failed: number; assets: number; sources: number; kits: number; ai: number; ai_cost: string }[]>`
      select
        (select count(*) from projects where user_id = ${id} and deleted_at is null)::int as projects,
        (select count(*) from export_jobs where user_id = ${id})::int as exports,
        (select count(*) from export_jobs where user_id = ${id} and status = 'failed')::int as failed,
        (select count(*) from user_assets where user_id = ${id} and status <> 'deleted')::int as assets,
        (select count(*) from browser_sources where user_id = ${id})::int as sources,
        (select count(*) from media_kits where user_id = ${id})::int as kits,
        (select count(*) from ai_usage where user_id = ${id})::int as ai,
        (select coalesce(sum(cost_micros), 0) from ai_usage where user_id = ${id}) as ai_cost`,
    sql<{ plan: string; status: string; current_period_end: Date | null }[]>`select plan, status, current_period_end from memberships where user_id = ${id}`,
  ]);
  return {
    profile: { id: p.id, email: p.email, displayName: p.display_name, avatarUrl: p.avatar_url, role: p.role, marketingOptIn: p.marketing_opt_in, createdAt: p.created_at, externalIds: p.external_ids ?? {} },
    orders: orders.map((o) => ({ id: o.id, status: o.status, provider: o.provider, totalCents: o.total_cents, items: o.items, createdAt: o.created_at })),
    entitlements: ents.map((e) => ({ id: e.id, productId: e.product_id, productName: e.name, productSlug: e.slug, source: e.source, orderId: e.order_id, createdAt: e.created_at, revokedAt: e.revoked_at })),
    counts: {
      projects: counts.projects,
      exports: counts.exports,
      exportsFailed: counts.failed,
      assets: counts.assets,
      sources: counts.sources,
      mediaKits: counts.kits,
      aiRequests: counts.ai,
      aiCostMicros: Number(counts.ai_cost),
    },
    membership: membership ? { plan: membership.plan, status: membership.status, currentPeriodEnd: membership.current_period_end } : null,
    spentCents: orders.filter((o) => o.status === 'paid' || o.status === 'fulfilled').reduce((a, o) => a + o.total_cents, 0),
  };
}

/** Manual grant (support, giveaways, sponsor comps). Reactivates a revoked entitlement. */
export async function grantProduct(userId: string, productId: string): Promise<{ id: string; created: boolean }> {
  const [u] = await sql`select 1 from profiles where id = ${userId}`;
  if (!u) throw notFound('Customer');
  const [p] = await sql`select 1 from products where id = ${productId}`;
  if (!p) throw badRequest('Unknown product');
  const [row] = await sql<{ id: string; created: boolean }[]>`
    insert into entitlements (user_id, product_id, source) values (${userId}, ${productId}, 'grant')
    on conflict (user_id, product_id) do update set
      revoked_at = null,
      source = case when entitlements.revoked_at is not null then 'grant' else entitlements.source end
    returning id, (xmax = 0) as created`;
  return row;
}

/** Set a role (customer / moderator / admin). Admins cannot change their own role (no self-lockout / self-promotion). */
export async function setCustomerRole(actorId: string, userId: string, role: 'admin' | 'moderator' | 'customer'): Promise<{ id: string; role: string }> {
  if (actorId === userId) throw new HttpError(403, 'forbidden', 'You cannot change your own role');
  const [row] = await sql<{ id: string; role: string }[]>`update profiles set role = ${role} where id = ${userId} returning id, role`;
  if (!row) throw notFound('Customer');
  return row;
}
