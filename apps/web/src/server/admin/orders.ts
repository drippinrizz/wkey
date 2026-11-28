import 'server-only';
import { sql } from '@/server/db';
import { HttpError, notFound } from '@/server/http';

export const ORDER_STATUSES = ['pending', 'paid', 'fulfilled', 'failed', 'expired', 'refunded'] as const;
export const ORDER_PROVIDERS = ['stripe', 'free', 'dev', 'admin'] as const;

export interface OrderFilters {
  status?: string;
  provider?: string;
  from?: string;
  to?: string;
  q?: string;
  userId?: string;
  page?: number;
}

export interface AdminOrderRow {
  id: string;
  email: string | null;
  userId: string;
  status: string;
  provider: string;
  totalCents: number;
  discountCents: number;
  items: number;
  itemNames: string[];
  promoCode: string | null;
  createdAt: Date;
  paidAt: Date | null;
  fulfilledAt: Date | null;
}

export const ORDERS_PAGE_SIZE = 50;

export async function listOrders(f: OrderFilters = {}): Promise<{ rows: AdminOrderRow[]; total: number; sumCents: number }> {
  const q = f.q?.trim();
  const like = q ? `%${q.replace(/[%_\\]/g, (m) => '\\' + m)}%` : null;
  const idPrefix = q && /^[0-9a-f-]{4,36}$/i.test(q) ? `${q.toLowerCase()}%` : null;
  const from = f.from && !Number.isNaN(Date.parse(f.from)) ? new Date(f.from) : null;
  const to = f.to && !Number.isNaN(Date.parse(f.to)) ? new Date(Date.parse(f.to) + 86_400_000) : null; // inclusive day
  const where = sql`
    where true
      ${f.status ? sql`and o.status = ${f.status}` : sql``}
      ${f.provider ? sql`and o.provider = ${f.provider}` : sql``}
      ${from ? sql`and o.created_at >= ${from}` : sql``}
      ${to ? sql`and o.created_at < ${to}` : sql``}
      ${f.userId ? sql`and o.user_id = ${f.userId}` : sql``}
      ${like ? sql`and (o.email ilike ${like} ${idPrefix ? sql`or o.id::text like ${idPrefix}` : sql``} or o.stripe_payment_intent_id = ${q!} or o.stripe_checkout_session_id = ${q!})` : sql``}`;
  const page = Math.max(1, f.page ?? 1);
  const [rows, [agg]] = await Promise.all([
    sql<{ id: string; email: string | null; user_id: string; status: string; provider: string; total_cents: number; discount_cents: number; items: number; names: string[] | null; code: string | null; created_at: Date; paid_at: Date | null; fulfilled_at: Date | null }[]>`
      select o.id, o.email, o.user_id, o.status, o.provider, o.total_cents, o.discount_cents, o.created_at, o.paid_at, o.fulfilled_at, pc.code,
        (select count(*) from order_items oi where oi.order_id = o.id)::int as items,
        (select array_agg(oi.name order by oi.created_at) from order_items oi where oi.order_id = o.id) as names
      from orders o left join promo_codes pc on pc.id = o.promo_code_id
      ${where}
      order by o.created_at desc
      limit ${ORDERS_PAGE_SIZE} offset ${(page - 1) * ORDERS_PAGE_SIZE}`,
    sql<{ n: number; s: string }[]>`
      select count(*)::int as n, coalesce(sum(o.total_cents) filter (where o.status in ('paid','fulfilled')), 0) as s from orders o ${where}`,
  ]);
  return {
    total: agg.n,
    sumCents: Number(agg.s),
    rows: rows.map((r) => ({
      id: r.id,
      email: r.email,
      userId: r.user_id,
      status: r.status,
      provider: r.provider,
      totalCents: r.total_cents,
      discountCents: r.discount_cents,
      items: r.items,
      itemNames: r.names ?? [],
      promoCode: r.code,
      createdAt: r.created_at,
      paidAt: r.paid_at,
      fulfilledAt: r.fulfilled_at,
    })),
  };
}

export interface OrderDetail {
  order: {
    id: string; userId: string; email: string | null; status: string; provider: string; currency: string;
    subtotalCents: number; discountCents: number; totalCents: number;
    promo: { id: string; code: string; kind: string; amount: number } | null;
    stripeCheckoutSessionId: string | null; stripePaymentIntentId: string | null;
    attribution: Record<string, unknown>;
    createdAt: Date; paidAt: Date | null; fulfilledAt: Date | null; refundedAt: Date | null;
  };
  customer: { id: string; email: string | null; displayName: string | null; role: string } | null;
  items: { id: string; productId: string; name: string; slug: string | null; kind: string | null; unitPriceCents: number; discountCents: number; totalCents: number }[];
  entitlements: { id: string; productId: string; productName: string; source: string; orderId: string | null; createdAt: Date; revokedAt: Date | null; viaBundle: boolean }[];
  paymentEvents: { id: string; type: string; receivedAt: Date; processedAt: Date | null; error: string | null }[];
  /** paid but no fulfilment recorded (or entitlements missing) */
  needsFulfillment: boolean;
  missingEntitlements: number;
}

export async function getOrderDetail(id: string): Promise<OrderDetail | null> {
  const [o] = await sql`
    select o.*, pc.code as promo_code, pc.kind as promo_kind, pc.amount as promo_amount
    from orders o left join promo_codes pc on pc.id = o.promo_code_id where o.id = ${id}`;
  if (!o) return null;
  const [customer] = await sql<{ id: string; email: string | null; display_name: string | null; role: string }[]>`
    select id, email, display_name, role from profiles where id = ${o.user_id}`;
  const items = await sql<{ id: string; product_id: string; name: string; slug: string | null; kind: string | null; unit_price_cents: number; discount_cents: number; total_cents: number }[]>`
    select oi.id, oi.product_id, oi.name, p.slug, p.kind, oi.unit_price_cents, oi.discount_cents, oi.total_cents
    from order_items oi left join products p on p.id = oi.product_id where oi.order_id = ${id} order by oi.created_at`;
  const productIds = items.map((i) => i.product_id);
  const ents = productIds.length
    ? await sql<{ id: string; product_id: string; name: string; source: string; order_id: string | null; created_at: Date; revoked_at: Date | null; via_bundle: boolean }[]>`
        with wanted as (
          select unnest(${productIds}::uuid[]) as product_id, false as via_bundle
          union
          select bi.product_id, true from bundle_items bi where bi.bundle_id = any(${productIds}::uuid[])
        )
        select e.id, e.product_id, p.name, e.source, e.order_id, e.created_at, e.revoked_at, bool_and(w.via_bundle) as via_bundle
        from entitlements e join products p on p.id = e.product_id
        left join wanted w on w.product_id = e.product_id
        where e.user_id = ${o.user_id} and (e.order_id = ${id} or e.product_id in (select product_id from wanted))
        group by e.id, p.name order by e.created_at`
    : [];
  const events = await sql<{ id: string; type: string; received_at: Date; processed_at: Date | null; error: string | null }[]>`
    select id, type, received_at, processed_at, error from payment_events
    where payload->'data'->'object'->'metadata'->>'order_id' = ${id}
       ${o.stripe_checkout_session_id ? sql`or payload->'data'->'object'->>'id' = ${o.stripe_checkout_session_id as string}` : sql``}
    order by received_at`;
  const activeTopLevel = new Set(ents.filter((e) => !e.revoked_at).map((e) => e.product_id));
  const missing = items.filter((i) => !activeTopLevel.has(i.product_id)).length;
  const status = o.status as string;
  return {
    order: {
      id: o.id,
      userId: o.user_id,
      email: o.email,
      status,
      provider: o.provider,
      currency: o.currency,
      subtotalCents: o.subtotal_cents,
      discountCents: o.discount_cents,
      totalCents: o.total_cents,
      promo: o.promo_code_id ? { id: o.promo_code_id, code: o.promo_code, kind: o.promo_kind, amount: o.promo_amount } : null,
      stripeCheckoutSessionId: o.stripe_checkout_session_id,
      stripePaymentIntentId: o.stripe_payment_intent_id,
      attribution: o.attribution ?? {},
      createdAt: o.created_at,
      paidAt: o.paid_at,
      fulfilledAt: o.fulfilled_at,
      refundedAt: o.refunded_at,
    },
    customer: customer ? { id: customer.id, email: customer.email, displayName: customer.display_name, role: customer.role } : null,
    items: items.map((i) => ({ id: i.id, productId: i.product_id, name: i.name, slug: i.slug, kind: i.kind, unitPriceCents: i.unit_price_cents, discountCents: i.discount_cents, totalCents: i.total_cents })),
    entitlements: ents.map((e) => ({ id: e.id, productId: e.product_id, productName: e.name, source: e.source, orderId: e.order_id, createdAt: e.created_at, revokedAt: e.revoked_at, viaBundle: !!e.via_bundle })),
    paymentEvents: events.map((e) => ({ id: e.id, type: e.type, receivedAt: e.received_at, processedAt: e.processed_at, error: e.error })),
    needsFulfillment: (status === 'paid' && !o.fulfilled_at) || ((status === 'paid' || status === 'fulfilled') && missing > 0),
    missingEntitlements: status === 'paid' || status === 'fulfilled' ? missing : 0,
  };
}

/** Stripe dashboard link for a payment intent (test mode unless the key is live). */
export function stripeDashboardUrl(paymentIntentId: string, live: boolean): string {
  return `https://dashboard.stripe.com/${live ? '' : 'test/'}payments/${encodeURIComponent(paymentIntentId)}`;
}

/**
 * ADMIN re-run of fulfilment — deliberately minimal and separate from commerce's fulfillOrder().
 * Mirrors the commerce rules: one entitlement per purchased product (source purchase/free) plus
 * the products inside a bundle (source bundle); existing rows are reactivated
 * (`on conflict (user_id, product_id) do update set revoked_at = null`). Marks the order fulfilled.
 * Idempotent: running it twice grants nothing new. Promo redemptions are incremented only on the
 * paid → fulfilled transition (exactly once per order).
 */
export async function adminRegrantOrder(orderId: string): Promise<{ granted: number; reactivated: number; transitioned: boolean }> {
  return sql.begin(async (tx) => {
    const [o] = await tx<{ id: string; user_id: string; status: string; fulfilled_at: Date | null; promo_code_id: string | null }[]>`
      select id, user_id, status, fulfilled_at, promo_code_id from orders where id = ${orderId} for update`;
    if (!o) throw notFound('Order');
    if (o.status !== 'paid' && o.status !== 'fulfilled') {
      throw new HttpError(409, 'not_paid', `Only paid orders can be fulfilled (this order is ${o.status})`);
    }
    const items = await tx<{ product_id: string; total_cents: number }[]>`select product_id, total_cents from order_items where order_id = ${orderId}`;
    let granted = 0;
    let reactivated = 0;
    const grant = async (productId: string, source: 'purchase' | 'free' | 'bundle') => {
      const [r] = await tx<{ inserted: boolean; was_revoked: boolean }[]>`
        with prev as (select revoked_at from entitlements where user_id = ${o.user_id} and product_id = ${productId})
        insert into entitlements (user_id, product_id, source, order_id)
        values (${o.user_id}, ${productId}, ${source}, ${orderId})
        on conflict (user_id, product_id) do update set revoked_at = null
        returning (xmax = 0) as inserted, coalesce((select revoked_at is not null from prev), false) as was_revoked`;
      if (r.inserted) granted++;
      else if (r.was_revoked) reactivated++;
    };
    for (const item of items) {
      await grant(item.product_id, item.total_cents > 0 ? 'purchase' : 'free');
      const children = await tx<{ product_id: string }[]>`select product_id from bundle_items where bundle_id = ${item.product_id}`;
      for (const c of children) await grant(c.product_id, 'bundle');
    }
    const transitioned = !o.fulfilled_at;
    await tx`update orders set status = 'fulfilled', fulfilled_at = coalesce(fulfilled_at, now()), paid_at = coalesce(paid_at, created_at) where id = ${orderId}`;
    if (transitioned && o.promo_code_id) await tx`update promo_codes set redemptions = redemptions + 1 where id = ${o.promo_code_id}`;
    return { granted, reactivated, transitioned };
  });
}

/**
 * Mark refunded in WKeyClub (money is refunded in the Stripe dashboard) and revoke the access the
 * order granted. Grants from other orders or manual grants are untouched.
 */
export async function markOrderRefunded(orderId: string): Promise<{ revoked: number }> {
  return sql.begin(async (tx) => {
    const [o] = await tx<{ id: string; user_id: string; status: string }[]>`select id, user_id, status from orders where id = ${orderId} for update`;
    if (!o) throw notFound('Order');
    if (o.status === 'refunded') return { revoked: 0 };
    if (o.status !== 'paid' && o.status !== 'fulfilled') throw new HttpError(409, 'not_paid', `Only paid orders can be refunded (this order is ${o.status})`);
    await tx`update orders set status = 'refunded', refunded_at = now() where id = ${orderId}`;
    const res = await tx`
      with wanted as (
        select product_id from order_items where order_id = ${orderId}
        union select bi.product_id from bundle_items bi join order_items oi on oi.product_id = bi.bundle_id where oi.order_id = ${orderId}
      )
      update entitlements set revoked_at = now()
      where user_id = ${o.user_id} and revoked_at is null
        and (order_id = ${orderId} or (order_id is null and source <> 'grant' and product_id in (select product_id from wanted)))`;
    return { revoked: res.count };
  });
}

export async function setEntitlementRevoked(id: string, revoked: boolean): Promise<{ id: string; userId: string; productId: string; revokedAt: Date | null }> {
  const [row] = await sql<{ id: string; user_id: string; product_id: string; revoked_at: Date | null }[]>`
    update entitlements set revoked_at = ${revoked ? sql`coalesce(revoked_at, now())` : sql`null`}
    where id = ${id} returning id, user_id, product_id, revoked_at`;
  if (!row) throw notFound('Entitlement');
  return { id: row.id, userId: row.user_id, productId: row.product_id, revokedAt: row.revoked_at };
}
