import 'server-only';
import type Stripe from 'stripe';
import { sql } from '@/server/db';
import { serverEnv, devAdaptersAllowed } from '@/lib/env';
import { HttpError } from '@/server/http';
import { stripeClient, SESSION_TTL_SECONDS } from '@/server/commerce/payments';
import { CREDIT_PACKS, type CreditPackId } from '@/lib/credits';

/**
 * AI credits. One prepaid balance per account (credit_balances), every change recorded in credit_ledger
 * with the balance after it. AI features call `spendCredits` before the model runs and `refundCredits`
 * when the call fails, so a creator never pays for an error. Packs are sold through Stripe Checkout
 * (metadata.kind = 'credits'); the webhook grants them once per purchase.
 */


export async function getBalance(userId: string): Promise<number> {
  const [row] = await sql<{ balance: number }[]>`select balance from credit_balances where user_id = ${userId}`;
  return row?.balance ?? 0;
}

export interface LedgerEntry {
  id: string;
  delta: number;
  balanceAfter: number;
  reason: 'purchase' | 'spend' | 'refund' | 'reversal' | 'grant';
  feature: string | null;
  createdAt: Date;
}

export async function creditHistory(userId: string, limit = 40): Promise<LedgerEntry[]> {
  const rows = await sql<{ id: string; delta: number; balance_after: number; reason: LedgerEntry['reason']; feature: string | null; created_at: Date }[]>`
    select id::text, delta, balance_after, reason, feature, created_at from credit_ledger
    where user_id = ${userId} order by id desc limit ${limit}`;
  return rows.map((r) => ({ id: r.id, delta: r.delta, balanceAfter: r.balance_after, reason: r.reason, feature: r.feature, createdAt: r.created_at }));
}

export interface Spend {
  /** ledger id of the spend; pass to refundCredits if the work fails */
  id: string;
  userId: string;
  amount: number;
  feature: string;
  balance: number;
}

/** Atomically take `amount` credits. Returns null (nothing taken) when the balance is too low. */
export async function trySpendCredits(userId: string, amount: number, feature: string): Promise<Spend | null> {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('credit amount must be a positive integer');
  return sql.begin(async (tx) => {
    const [row] = await tx<{ balance: number }[]>`
      update credit_balances set balance = balance - ${amount}, updated_at = now()
      where user_id = ${userId} and balance >= ${amount} returning balance`;
    if (!row) return null;
    const [entry] = await tx<{ id: string }[]>`
      insert into credit_ledger (user_id, delta, balance_after, reason, feature)
      values (${userId}, ${-amount}, ${row.balance}, 'spend', ${feature}) returning id::text`;
    return { id: entry.id, userId, amount, feature, balance: row.balance };
  });
}

export function insufficientCredits(needed: number, balance: number) {
  return new HttpError(
    402,
    'insufficient_credits',
    balance > 0 ? `This costs ${needed} credits and you have ${balance}. Buy more credits to keep going.` : `This costs ${needed} credits. Buy credits to use AI.`,
    { needed, balance },
  );
}

/** Take credits or throw 402 insufficient_credits. */
export async function spendCredits(userId: string, amount: number, feature: string): Promise<Spend> {
  const spend = await trySpendCredits(userId, amount, feature);
  if (!spend) throw insufficientCredits(amount, await getBalance(userId));
  return spend;
}

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === '23505';

/** Add credits once per (reason, ref). Returns the new balance, or null when this ref was already applied. */
async function addCredits(userId: string, amount: number, reason: 'purchase' | 'refund' | 'grant', ref: string, feature: string | null = null): Promise<number | null> {
  try {
    return await sql.begin(async (tx) => {
      const [row] = await tx<{ balance: number }[]>`
        insert into credit_balances (user_id, balance) values (${userId}, ${amount})
        on conflict (user_id) do update set balance = credit_balances.balance + ${amount}, updated_at = now()
        returning balance`;
      await tx`insert into credit_ledger (user_id, delta, balance_after, reason, feature, ref)
        values (${userId}, ${amount}, ${row.balance}, ${reason}, ${feature}, ${ref})`;
      return row.balance;
    });
  } catch (e) {
    if (isUniqueViolation(e)) return null;
    throw e;
  }
}

/** Give back a spend (the AI call failed). Safe to call more than once. */
export async function refundCredits(spend: Spend): Promise<void> {
  await addCredits(spend.userId, spend.amount, 'refund', spend.id, spend.feature);
}

/** Admin/promo grant, idempotent per ref. */
export async function grantCredits(userId: string, amount: number, ref: string): Promise<number | null> {
  return addCredits(userId, amount, 'grant', ref);
}

/** Run paid work: take the credits first, give them back if the work throws. */
export async function withCredits<T>(userId: string, amount: number, feature: string, work: (spend: Spend) => Promise<T>): Promise<T> {
  const spend = await spendCredits(userId, amount, feature);
  try {
    return await work(spend);
  } catch (e) {
    await refundCredits(spend).catch((err) => console.error('[credits] refund failed', spend.id, err));
    throw e;
  }
}

/* ------------------------------------------------------------------ purchases */

interface PurchaseRow {
  id: string;
  user_id: string;
  pack: string;
  credits: number;
  amount_cents: number;
  currency: string;
  status: 'pending' | 'paid' | 'expired' | 'failed' | 'refunded';
  provider: 'stripe' | 'dev';
  stripe_checkout_session_id: string | null;
}

export async function getPurchase(userId: string, id: string): Promise<{ id: string; status: PurchaseRow['status']; credits: number } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await sql<PurchaseRow[]>`select * from credit_purchases where id = ${id} and user_id = ${userId}`;
  return row ? { id: row.id, status: row.status, credits: row.credits } : null;
}

async function markPaidAndGrant(purchase: PurchaseRow, paymentIntentId: string | null): Promise<{ granted: boolean; balance: number }> {
  await sql`update credit_purchases set status = 'paid', stripe_payment_intent_id = coalesce(${paymentIntentId}, stripe_payment_intent_id), error = null, updated_at = now()
    where id = ${purchase.id} and status <> 'refunded'`;
  const balance = await addCredits(purchase.user_id, purchase.credits, 'purchase', purchase.id, purchase.pack);
  return { granted: balance !== null, balance: balance ?? (await getBalance(purchase.user_id)) };
}

/** Start buying a pack. Returns the URL to send the browser to (Stripe Checkout, or straight back in dev). */
export async function createCreditCheckout(user: { id: string; email: string | null }, packId: CreditPackId): Promise<{ url: string; purchaseId: string }> {
  const pack = CREDIT_PACKS.find((p) => p.id === packId);
  if (!pack) throw new HttpError(400, 'bad_pack', 'Unknown credit pack');
  const env = serverEnv();
  const stripe = env.paymentsMode === 'stripe';
  if (!stripe && !devAdaptersAllowed()) throw new HttpError(503, 'payments_unavailable', 'Payments are not configured');

  const [purchase] = await sql<PurchaseRow[]>`
    insert into credit_purchases (user_id, pack, credits, amount_cents, provider)
    values (${user.id}, ${pack.id}, ${pack.credits}, ${pack.priceCents}, ${stripe ? 'stripe' : 'dev'}) returning *`;

  if (!stripe) {
    // dev/test server without Stripe: simulate a successful payment
    await markPaidAndGrant(purchase, null);
    return { url: `/credits?paid=${purchase.id}`, purchaseId: purchase.id };
  }

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: 'payment',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: pack.priceCents,
          product_data: { name: `${pack.credits.toLocaleString('en-US')} AI credits`, description: `WKeyClub AI credits (${pack.label} pack). Used by the AI thumbnail generator and AI chat questions.` },
        },
      },
    ],
    metadata: { kind: 'credits', credit_purchase_id: purchase.id },
    payment_intent_data: { metadata: { kind: 'credits', credit_purchase_id: purchase.id } },
    client_reference_id: user.id,
    ...(user.email ? { customer_email: user.email } : {}),
    success_url: `${env.siteUrl}/credits?paid=${purchase.id}`,
    cancel_url: `${env.siteUrl}/credits?canceled=1`,
    expires_at: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const session = await stripeClient().checkout.sessions.create(params, { idempotencyKey: `credits-${purchase.id}` });
  if (!session.url) throw new Error('Stripe returned a session without a URL');
  await sql`update credit_purchases set stripe_checkout_session_id = ${session.id}, updated_at = now() where id = ${purchase.id}`;
  return { url: session.url, purchaseId: purchase.id };
}

/* ------------------------------------------------------------------ webhook */

export type CreditsOutcome = { status: 'processed'; action: string } | { status: 'ignored'; reason: string } | { status: 'flagged'; reason: string };

/** Find the purchase by the session id we stored; metadata is only a fallback and must agree. */
async function purchaseFor(session: Stripe.Checkout.Session): Promise<PurchaseRow | null> {
  const [bySession] = await sql<PurchaseRow[]>`select * from credit_purchases where stripe_checkout_session_id = ${session.id}`;
  let row = bySession ?? null;
  if (!row) {
    const metaId = session.metadata?.credit_purchase_id;
    if (!metaId || !/^[0-9a-f-]{36}$/i.test(metaId)) return null;
    const [byMeta] = await sql<PurchaseRow[]>`
      update credit_purchases set stripe_checkout_session_id = ${session.id}, updated_at = now()
      where id = ${metaId} and provider = 'stripe' and stripe_checkout_session_id is null returning *`;
    row = byMeta ?? null;
  }
  if (row && session.client_reference_id && session.client_reference_id !== row.user_id) return null;
  return row;
}

export async function creditsSessionPaid(session: Stripe.Checkout.Session): Promise<CreditsOutcome> {
  const purchase = await purchaseFor(session);
  if (!purchase) return { status: 'flagged', reason: `no credit purchase for session ${session.id}` };
  if (session.payment_status !== 'paid') return { status: 'ignored', reason: `payment_status=${session.payment_status}` };
  if (session.amount_total !== purchase.amount_cents || (session.currency ?? '').toLowerCase() !== purchase.currency) {
    await sql`update credit_purchases set status = 'failed', error = 'amount mismatch', updated_at = now() where id = ${purchase.id}`;
    return { status: 'flagged', reason: `credit purchase ${purchase.id} expects ${purchase.amount_cents} ${purchase.currency}, session paid ${session.amount_total} ${session.currency}` };
  }
  if (purchase.status === 'refunded') return { status: 'flagged', reason: `credit purchase ${purchase.id} already refunded; completion not applied` };
  const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;
  const res = await markPaidAndGrant(purchase, pi);
  return { status: 'processed', action: res.granted ? `granted ${purchase.credits} credits` : 'already_granted' };
}

export async function creditsSessionClosed(session: Stripe.Checkout.Session, status: 'expired' | 'failed'): Promise<CreditsOutcome> {
  const purchase = await purchaseFor(session);
  if (!purchase) return { status: 'ignored', reason: `no credit purchase for session ${session.id}` };
  await sql`update credit_purchases set status = ${status}, updated_at = now() where id = ${purchase.id} and status = 'pending'`;
  return { status: 'processed', action: status };
}

/**
 * A refunded charge for a credit pack: take the pack's credits back (as many as are left) and flag any
 * that were already spent. Returns null when the payment intent is not a credit purchase.
 */
export async function creditsRefunded(paymentIntentId: string, fullRefund: boolean): Promise<CreditsOutcome | null> {
  const [purchase] = await sql<PurchaseRow[]>`select * from credit_purchases where stripe_payment_intent_id = ${paymentIntentId}`;
  if (!purchase) return null;
  if (!fullRefund) return { status: 'flagged', reason: `partial refund on credit purchase ${purchase.id}. Credits kept; adjust by hand if needed` };
  if (purchase.status === 'refunded') return { status: 'processed', action: 'already_refunded' };
  const taken = await sql.begin(async (tx) => {
    await tx`update credit_purchases set status = 'refunded', updated_at = now() where id = ${purchase.id}`;
    const [bal] = await tx<{ balance: number }[]>`select balance from credit_balances where user_id = ${purchase.user_id} for update`;
    const take = Math.min(purchase.credits, bal?.balance ?? 0);
    if (take > 0) {
      const [row] = await tx<{ balance: number }[]>`
        update credit_balances set balance = balance - ${take}, updated_at = now() where user_id = ${purchase.user_id} returning balance`;
      await tx`insert into credit_ledger (user_id, delta, balance_after, reason, feature, ref)
        values (${purchase.user_id}, ${-take}, ${row.balance}, 'reversal', ${purchase.pack}, ${purchase.id})`;
    }
    return take;
  });
  if (taken < purchase.credits) {
    return { status: 'flagged', reason: `credit purchase ${purchase.id} refunded; took back ${taken} of ${purchase.credits} credits (${purchase.credits - taken} were already spent)` };
  }
  return { status: 'processed', action: `refunded, took back ${taken} credits` };
}
