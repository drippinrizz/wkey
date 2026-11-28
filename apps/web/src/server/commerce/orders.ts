import 'server-only';
import { sql } from '@/server/db';

export type OrderStatus = 'pending' | 'paid' | 'fulfilled' | 'failed' | 'expired' | 'refunded';
export type OrderProvider = 'stripe' | 'free' | 'dev' | 'admin';

export interface OrderRow {
  id: string;
  user_id: string;
  email: string | null;
  status: OrderStatus;
  provider: OrderProvider;
  currency: string;
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  promo_code_id: string | null;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  attribution: Record<string, unknown>;
  created_at: Date;
  paid_at: Date | null;
  fulfilled_at: Date | null;
  refunded_at: Date | null;
}

export interface OrderItemView {
  productId: string;
  slug: string;
  name: string;
  kind: string;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
}

export interface OrderView {
  id: string;
  status: OrderStatus;
  provider: OrderProvider;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  promoCode: string | null;
  items: OrderItemView[];
  createdAt: Date;
  paidAt: Date | null;
  fulfilledAt: Date | null;
  refundedAt: Date | null;
}

type JoinedRow = OrderRow & { promo_code: string | null };
type ItemRow = { order_id: string; product_id: string; slug: string; kind: string; name: string; unit_price_cents: number; discount_cents: number; total_cents: number };

function toView(o: JoinedRow, items: ItemRow[]): OrderView {
  return {
    id: o.id,
    status: o.status,
    provider: o.provider,
    currency: o.currency,
    subtotalCents: o.subtotal_cents,
    discountCents: o.discount_cents,
    totalCents: o.total_cents,
    promoCode: o.promo_code,
    items: items.map((i) => ({
      productId: i.product_id,
      slug: i.slug,
      name: i.name,
      kind: i.kind,
      unitPriceCents: i.unit_price_cents,
      discountCents: i.discount_cents,
      totalCents: i.total_cents,
    })),
    createdAt: o.created_at,
    paidAt: o.paid_at,
    fulfilledAt: o.fulfilled_at,
    refundedAt: o.refunded_at,
  };
}

async function itemsFor(orderIds: string[]): Promise<ItemRow[]> {
  if (!orderIds.length) return [];
  return sql<ItemRow[]>`
    select oi.order_id, oi.product_id, p.slug, p.kind, oi.name, oi.unit_price_cents, oi.discount_cents, oi.total_cents
    from order_items oi join products p on p.id = oi.product_id
    where oi.order_id in ${sql(orderIds)}
    order by oi.created_at asc, oi.id asc`;
}

/** Owner-scoped order read. Returns null for unknown ids AND for other users' orders (no existence leak). */
export async function getOrderForUser(orderId: string, userId: string): Promise<OrderView | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)) return null;
  const [o] = await sql<JoinedRow[]>`
    select o.*, pc.code::text as promo_code from orders o left join promo_codes pc on pc.id = o.promo_code_id
    where o.id = ${orderId} and o.user_id = ${userId}`;
  if (!o) return null;
  return toView(o, await itemsFor([o.id]));
}

export async function listOrdersForUser(userId: string, limit = 50): Promise<OrderView[]> {
  const orders = await sql<JoinedRow[]>`
    select o.*, pc.code::text as promo_code from orders o left join promo_codes pc on pc.id = o.promo_code_id
    where o.user_id = ${userId}
      -- abandoned checkouts are noise in a purchase history
      and o.status <> 'expired'
    order by o.created_at desc
    limit ${limit}`;
  const items = await itemsFor(orders.map((o) => o.id));
  return orders.map((o) => toView(o, items.filter((i) => i.order_id === o.id)));
}

/** JSON shape for GET /api/orders/[id] (docs/CONTRACTS.md + additive fields). */
export function publicOrder(o: OrderView) {
  return {
    id: o.id,
    status: o.status,
    currency: o.currency,
    subtotalCents: o.subtotalCents,
    discountCents: o.discountCents,
    totalCents: o.totalCents,
    items: o.items.map((i) => ({ productId: i.productId, name: i.name, slug: i.slug, totalCents: i.totalCents })),
    createdAt: o.createdAt.toISOString(),
    fulfilledAt: o.fulfilledAt?.toISOString() ?? null,
  };
}
