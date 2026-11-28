import 'server-only';
import { sql, type Tx } from '@/server/db';
import { track } from '@/server/analytics';
import { HttpError, notFound } from '@/server/http';
import { recordSaleEarningsInTx, reverseEarningsInTx } from '@/server/market/earnings';
import type { OrderProvider, OrderRow, OrderStatus } from './orders';

export interface FulfillResult {
  orderId: string;
  /** true when this call performed the fulfilment; false when it was already fulfilled (idempotent no-op) */
  fulfilled: boolean;
  status: OrderStatus;
  grantedProductIds: string[];
}

type FulfillOpts = { provider: OrderProvider; paymentIntentId?: string | null };
type TxResult = { order: OrderRow; fulfilled: boolean; granted: string[]; slugs: string[] };

/** The transactional part of fulfilment, for callers that already hold a transaction (e.g. free claims). */
export async function fulfillInTx(tx: Tx, orderId: string, opts: FulfillOpts): Promise<TxResult> {
  const [order] = await tx<OrderRow[]>`select * from orders where id = ${orderId} for update`;
  if (!order) throw notFound('Order');
  if (order.status === 'fulfilled') {
    return { order, fulfilled: false, granted: [] as string[], slugs: [] as string[] };
  }
  if (order.status === 'refunded') throw new HttpError(409, 'order_refunded', 'This order was refunded and cannot be fulfilled');

  const items = await tx<{ product_id: string; slug: string }[]>`
    select oi.product_id, p.slug from order_items oi join products p on p.id = oi.product_id where oi.order_id = ${orderId}`;
  const source = opts.provider === 'free' ? 'free' : 'purchase';

  const [updated] = await tx<OrderRow[]>`
    update orders set
      status = 'fulfilled',
      provider = ${opts.provider},
      paid_at = coalesce(paid_at, now()),
      fulfilled_at = now(),
      stripe_payment_intent_id = coalesce(${opts.paymentIntentId ?? null}, stripe_payment_intent_id)
    where id = ${orderId}
    returning *`;

  const productIds = [...new Set(items.map((i) => i.product_id))];
  for (const pid of productIds) {
    await tx`
      insert into entitlements (user_id, product_id, source, order_id)
      values (${order.user_id}, ${pid}, ${source}, ${orderId})
      on conflict (user_id, product_id) do update set
        order_id = case when entitlements.revoked_at is not null then excluded.order_id else entitlements.order_id end,
        source = case when entitlements.revoked_at is not null then excluded.source else entitlements.source end,
        revoked_at = null`;
  }
  // creator marketplace: write each creator's earnings for this order (idempotent per order item)
  await recordSaleEarningsInTx(tx, orderId);
  if (order.promo_code_id) {
    // never exceed max_redemptions (concurrent checkouts): the paid order is still honoured, the overflow is logged
    const bumped = await tx`
      update promo_codes set redemptions = redemptions + 1
      where id = ${order.promo_code_id} and (max_redemptions is null or redemptions < max_redemptions) returning id`;
    if (!bumped.length) console.warn('[fulfil] promo over its redemption limit (concurrent checkout)', { orderId, promo: order.promo_code_id });
  }
  return { order: updated, fulfilled: true, granted: productIds, slugs: items.map((i) => i.slug) };
}

export async function trackFulfilment(result: TxResult, provider: OrderProvider) {
  if (!result.fulfilled) return;
  const props = { orderId: result.order.id, totalCents: result.order.total_cents, items: result.slugs, provider };
  await track(result.order.total_cents > 0 ? 'purchase' : 'claim_free', props, { userId: result.order.user_id });
}

/**
 * Fulfil an order: mark it paid + fulfilled and grant entitlements, in one transaction with the order
 * row locked (`for update`) so concurrent webhook deliveries / double-clicks cannot double-grant.
 * Idempotent: an already-fulfilled order is a no-op. Bundles are granted as the bundle product;
 * `entitledProductIds/entitledTemplateIds` expand bundle items at read time.
 */
export async function fulfillOrder(orderId: string, opts: FulfillOpts): Promise<FulfillResult> {
  const result = await sql.begin((tx) => fulfillInTx(tx, orderId, opts));
  await trackFulfilment(result, opts.provider);
  return { orderId, fulfilled: result.fulfilled, status: result.order.status, grantedProductIds: result.granted };
}

/** Move a pending order to a terminal non-paid state (failed / expired). Never touches fulfilled orders. */
export async function markOrderUnpaid(orderId: string, status: 'failed' | 'expired'): Promise<boolean> {
  const rows = await sql`update orders set status = ${status} where id = ${orderId} and status = 'pending' returning id`;
  return rows.length > 0;
}

/** Refund: mark the order refunded and revoke the entitlements it granted. Idempotent. */
export async function refundOrder(orderId: string): Promise<{ revoked: number; changed: boolean }> {
  return sql.begin(async (tx) => {
    const [order] = await tx<OrderRow[]>`select * from orders where id = ${orderId} for update`;
    if (!order) throw notFound('Order');
    if (order.status === 'refunded') return { revoked: 0, changed: false };
    await tx`update orders set status = 'refunded', refunded_at = now() where id = ${orderId}`;
    // creator marketplace: reverse any creator earnings this order produced (idempotent)
    await reverseEarningsInTx(tx, orderId);
    // revoke what this order granted — unless another paid order by the same user also covers the product
    const revoked = await tx`
      update entitlements e set revoked_at = now()
      where e.order_id = ${orderId} and e.revoked_at is null
        and not exists (
          select 1 from order_items oi join orders o on o.id = oi.order_id
          where oi.product_id = e.product_id and o.user_id = e.user_id and o.id <> ${orderId} and o.status in ('paid', 'fulfilled'))
      returning id`;
    return { revoked: revoked.length, changed: true };
  });
}
