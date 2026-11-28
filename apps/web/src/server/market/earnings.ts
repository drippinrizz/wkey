import 'server-only';
import { sql, type Tx } from '@/server/db';
import { badRequest, HttpError } from '@/server/http';
import { requireActiveSeller } from './sellers';

/**
 * Creator money. Append-only `creator_earnings` ledger:
 *   sale   — written by fulfilment, one row per order item of a creator product (idempotent)
 *   refund — written by order refunds, exact reversal of the sale row (idempotent)
 * Payouts live in `creator_payouts`; requested and paid payouts both reduce the available
 * balance, and a failed payout releases its amount automatically (no reversal row needed).
 * Commission is snapshotted from creator_profiles.commission_bps at sale time.
 */

export const HOLD_DAYS = 7;
export const MIN_PAYOUT_CENTS = 1000;

/** Called inside the fulfilment transaction, after entitlements are granted. */
export async function recordSaleEarningsInTx(tx: Tx, orderId: string): Promise<void> {
  await tx`
    insert into creator_earnings (creator_id, kind, product_id, product_name, order_id, order_item_id, gross_cents, commission_cents, net_cents)
    select
      p.creator_id, 'sale', p.id, p.name, oi.order_id, oi.id,
      oi.total_cents,
      (oi.total_cents * coalesce(cp.commission_bps, 1000) / 10000)::int,
      oi.total_cents - (oi.total_cents * coalesce(cp.commission_bps, 1000) / 10000)::int
    from order_items oi
    join orders o on o.id = oi.order_id
    join products p on p.id = oi.product_id
    left join creator_profiles cp on cp.user_id = p.creator_id
    where oi.order_id = ${orderId} and p.creator_id is not null and oi.total_cents > 0
      and o.user_id <> p.creator_id -- buying your own asset earns nothing
    on conflict (order_item_id, kind) where order_item_id is not null do nothing`;
}

/** Called inside the refund transaction: mirror every sale row of the order with a reversal. */
export async function reverseEarningsInTx(tx: Tx, orderId: string): Promise<void> {
  await tx`
    insert into creator_earnings (creator_id, kind, product_id, product_name, order_id, order_item_id, gross_cents, commission_cents, net_cents)
    select creator_id, 'refund', product_id, product_name, order_id, order_item_id, -gross_cents, -commission_cents, -net_cents
    from creator_earnings
    where order_id = ${orderId} and kind = 'sale'
    on conflict (order_item_id, kind) where order_item_id is not null do nothing`;
}

export interface EarningsSummary {
  balanceCents: number;
  availableCents: number;
  pendingCents: number;
  lifetimeGrossCents: number;
  lifetimeNetCents: number;
  holdDays: number;
  minPayoutCents: number;
  payoutEmail: string | null;
  recent: { id: string; kind: string; productName: string | null; grossCents: number; netCents: number; createdAt: Date }[];
  payouts: { id: string; amountCents: number; status: string; requestedAt: Date; processedAt: Date | null; note: string | null }[];
}

async function balances(userId: string): Promise<{ balance: number; available: number }> {
  const [row] = await sql<{ earned: string | null; released: string | null; held: string | null }[]>`
    select
      sum(net_cents) as earned,
      sum(net_cents) filter (where kind <> 'sale' or created_at <= now() - make_interval(days => ${HOLD_DAYS})) as released,
      (select coalesce(sum(amount_cents), 0) from creator_payouts where creator_id = ${userId} and status in ('requested', 'paid')) as held
    from creator_earnings where creator_id = ${userId}`;
  const earned = Number(row?.earned ?? 0);
  const released = Number(row?.released ?? 0);
  const held = Number(row?.held ?? 0);
  return { balance: Math.max(0, earned - held), available: Math.max(0, released - held) };
}

export async function earningsSummary(userId: string): Promise<EarningsSummary> {
  const seller = await requireActiveSeller(userId);
  const { balance, available } = await balances(userId);
  const [life] = await sql<{ gross: string | null; net: string | null }[]>`
    select sum(gross_cents) as gross, sum(net_cents) as net from creator_earnings where creator_id = ${userId} and kind = 'sale'`;
  const recent = await sql<{ id: string; kind: string; product_name: string | null; gross_cents: number; net_cents: number; created_at: Date }[]>`
    select id, kind, product_name, gross_cents, net_cents, created_at from creator_earnings
    where creator_id = ${userId} order by created_at desc limit 50`;
  const payouts = await sql<{ id: string; amount_cents: number; status: string; requested_at: Date; processed_at: Date | null; note: string | null }[]>`
    select id, amount_cents, status, requested_at, processed_at, note from creator_payouts
    where creator_id = ${userId} order by requested_at desc limit 20`;
  return {
    balanceCents: balance,
    availableCents: available,
    pendingCents: Math.max(0, balance - available),
    lifetimeGrossCents: Number(life?.gross ?? 0),
    lifetimeNetCents: Number(life?.net ?? 0),
    holdDays: HOLD_DAYS,
    minPayoutCents: MIN_PAYOUT_CENTS,
    payoutEmail: seller.payoutEmail,
    recent: recent.map((r) => ({ id: r.id, kind: r.kind, productName: r.product_name, grossCents: r.gross_cents, netCents: r.net_cents, createdAt: r.created_at })),
    payouts: payouts.map((p) => ({ id: p.id, amountCents: p.amount_cents, status: p.status, requestedAt: p.requested_at, processedAt: p.processed_at, note: p.note })),
  };
}

export async function requestPayout(userId: string, amountCents: number): Promise<{ id: string }> {
  const seller = await requireActiveSeller(userId);
  if (!seller.payoutEmail) throw badRequest('Add a payout email to your store first');
  if (!Number.isInteger(amountCents) || amountCents < MIN_PAYOUT_CENTS) {
    throw badRequest(`Minimum payout is $${MIN_PAYOUT_CENTS / 100}`);
  }
  return sql.begin(async (tx) => {
    // serialize per creator so two concurrent requests can't both pass the balance check
    await tx`select pg_advisory_xact_lock(hashtext(${'payout:' + userId}))`;
    const { available } = await balances(userId);
    if (amountCents > available) throw new HttpError(409, 'insufficient_balance', `Only $${(available / 100).toFixed(2)} is available for payout`);
    const [row] = await tx<{ id: string }[]>`
      insert into creator_payouts (creator_id, amount_cents, destination)
      values (${userId}, ${amountCents}, ${seller.payoutEmail})
      returning id`;
    return { id: row.id };
  });
}
