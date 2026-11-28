import { describe, it, expect, afterAll, vi } from 'vitest';
import Stripe from 'stripe';
import { sql } from '@/server/db';
import { handleStripeEvent, verifyStripeEvent } from '@/server/commerce/webhook';
import { createCreditCheckout, getBalance, grantCredits, refundCredits, spendCredits, trySpendCredits, withCredits, getPurchase } from '@/server/credits';
import { CREDIT_PACKS } from '@/lib/credits';
import { makeUser } from './studio-helpers';
import { rand } from './commerce-fixtures';

const created: Stripe.Checkout.SessionCreateParams[] = [];
vi.mock('@/server/commerce/payments', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/server/commerce/payments')>();
  return {
    ...real,
    stripeClient: () => ({
      checkout: {
        sessions: {
          create: async (params: Stripe.Checkout.SessionCreateParams) => {
            created.push(params);
            return { id: `cs_test_${rand()}`, url: 'https://checkout.stripe.test/session' };
          },
        },
      },
    }),
  };
});
vi.mock('@/lib/env', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/env')>();
  return { ...real, serverEnv: () => ({ ...real.serverEnv(), paymentsMode: 'stripe' as const }) };
});

const SECRET = 'whsec_test_' + 'c'.repeat(24);
const stripe = new Stripe('sk_test_dummy');
async function deliver(event: Record<string, unknown>) {
  const payload = JSON.stringify(event);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return handleStripeEvent(verifyStripeEvent(payload, header, SECRET));
}

function sessionEvent(type: string, session: Record<string, unknown>) {
  return { id: `evt_${rand()}`, object: 'event', type, api_version: '2025-01-01', created: Math.floor(Date.now() / 1000), data: { object: { object: 'checkout.session', currency: 'usd', payment_status: 'paid', ...session } } };
}

async function startPurchase(tag: string, packId: (typeof CREDIT_PACKS)[number]['id'] = 'starter') {
  const user = await makeUser(tag);
  const { purchaseId, url } = await createCreditCheckout({ id: user.id, email: `${tag}@example.com` }, packId);
  const [row] = await sql<{ stripe_checkout_session_id: string }[]>`select stripe_checkout_session_id from credit_purchases where id = ${purchaseId}`;
  const pack = CREDIT_PACKS.find((p) => p.id === packId)!;
  return { user, purchaseId, url, sessionId: row.stripe_checkout_session_id, pack };
}

afterAll(async () => {
  await sql.end();
});

describe('credit ledger', () => {
  it('spends atomically, never goes negative, and refunds once', async () => {
    const user = await makeUser('cr-ledger');
    expect(await getBalance(user.id)).toBe(0);
    expect(await trySpendCredits(user.id, 1, 'thumbnail_fill')).toBeNull();
    await expect(spendCredits(user.id, 1, 'thumbnail_fill')).rejects.toMatchObject({ status: 402, code: 'insufficient_credits' });

    expect(await grantCredits(user.id, 25, `t-${user.id}`)).toBe(25);
    expect(await grantCredits(user.id, 25, `t-${user.id}`)).toBeNull(); // same ref: applied once
    expect(await getBalance(user.id)).toBe(25);

    // 4 concurrent spends of 10 against 25: exactly 2 succeed
    const results = await Promise.all([1, 2, 3, 4].map(() => trySpendCredits(user.id, 10, 'thumbnail_fill')));
    expect(results.filter(Boolean)).toHaveLength(2);
    expect(await getBalance(user.id)).toBe(5);

    const spend = results.find(Boolean)!;
    await refundCredits(spend);
    await refundCredits(spend);
    expect(await getBalance(user.id)).toBe(15);

    const ledger = await sql<{ delta: number; balance_after: number; reason: string }[]>`select delta, balance_after, reason from credit_ledger where user_id = ${user.id} order by id`;
    expect(ledger.map((l) => l.reason)).toEqual(['grant', 'spend', 'spend', 'refund']);
    expect(ledger.at(-1)).toMatchObject({ delta: 10, balance_after: 15 });
  });

  it('withCredits refunds when the work throws', async () => {
    const user = await makeUser('cr-with');
    await grantCredits(user.id, 10, `t-${user.id}`);
    await expect(withCredits(user.id, 10, 'thumbnail_fill', async () => { throw new Error('model down'); })).rejects.toThrow('model down');
    expect(await getBalance(user.id)).toBe(10);
    expect(await withCredits(user.id, 10, 'thumbnail_fill', async (s) => s.balance)).toBe(0);
  });
});

describe('buying credit packs', () => {
  it('creates a Stripe session for the pack, tagged for the webhook', async () => {
    const { user, purchaseId, url, pack } = await startPurchase('cr-buy', 'creator');
    expect(url).toBe('https://checkout.stripe.test/session');
    const params = created.at(-1)!;
    expect(params.mode).toBe('payment');
    expect(params.line_items).toEqual([expect.objectContaining({ quantity: 1, price_data: expect.objectContaining({ currency: 'usd', unit_amount: pack.priceCents }) })]);
    expect(params.metadata).toEqual({ kind: 'credits', credit_purchase_id: purchaseId });
    expect(params.client_reference_id).toBe(user.id);
    expect(params.success_url).toMatch(new RegExp(`/credits\\?paid=${purchaseId}$`));
    expect(await getPurchase(user.id, purchaseId)).toMatchObject({ status: 'pending', credits: pack.credits });
    expect(await getBalance(user.id)).toBe(0); // nothing until Stripe says paid
  });

  it('grants the pack once when Stripe confirms payment, even on duplicate deliveries', async () => {
    const { user, purchaseId, sessionId, pack } = await startPurchase('cr-paid');
    const session = { id: sessionId, amount_total: pack.priceCents, payment_intent: `pi_${rand()}`, client_reference_id: user.id, metadata: { kind: 'credits', credit_purchase_id: purchaseId } };
    const event = sessionEvent('checkout.session.completed', session);
    expect(await deliver(event)).toMatchObject({ status: 'processed', action: `granted ${pack.credits} credits` });
    expect(await deliver(event)).toEqual({ status: 'duplicate' });
    // a different event for the same session (e.g. async_payment_succeeded) doesn't double-grant
    expect(await deliver(sessionEvent('checkout.session.async_payment_succeeded', session))).toMatchObject({ status: 'processed', action: 'already_granted' });
    expect(await getBalance(user.id)).toBe(pack.credits);
    expect(await getPurchase(user.id, purchaseId)).toMatchObject({ status: 'paid' });
  });

  it('refuses a session whose amount does not match the pack', async () => {
    const { user, purchaseId, sessionId } = await startPurchase('cr-mismatch');
    const out = await deliver(sessionEvent('checkout.session.completed', { id: sessionId, amount_total: 1, payment_intent: `pi_${rand()}`, client_reference_id: user.id, metadata: { kind: 'credits', credit_purchase_id: purchaseId } }));
    expect(out).toMatchObject({ status: 'flagged' });
    expect(await getBalance(user.id)).toBe(0);
  });

  it('refuses a session claimed by a different user', async () => {
    const { user, purchaseId, sessionId, pack } = await startPurchase('cr-wrong-user');
    const out = await deliver(sessionEvent('checkout.session.completed', { id: sessionId, amount_total: pack.priceCents, payment_intent: `pi_${rand()}`, client_reference_id: '00000000-0000-4000-8000-000000000000', metadata: { kind: 'credits', credit_purchase_id: purchaseId } }));
    expect(out).toMatchObject({ status: 'flagged' });
    expect(await getBalance(user.id)).toBe(0);
  });

  it('marks abandoned checkouts expired', async () => {
    const { user, purchaseId, sessionId } = await startPurchase('cr-expired');
    await deliver(sessionEvent('checkout.session.expired', { id: sessionId, payment_status: 'unpaid', metadata: { kind: 'credits', credit_purchase_id: purchaseId } }));
    expect(await getPurchase(user.id, purchaseId)).toMatchObject({ status: 'expired' });
  });

  it('takes credits back on a full refund and flags what was already spent', async () => {
    const { user, purchaseId, sessionId, pack } = await startPurchase('cr-refund');
    const pi = `pi_${rand()}`;
    await deliver(sessionEvent('checkout.session.completed', { id: sessionId, amount_total: pack.priceCents, payment_intent: pi, client_reference_id: user.id, metadata: { kind: 'credits', credit_purchase_id: purchaseId } }));
    await spendCredits(user.id, 30, 'thumbnail_fill');

    const refund = { id: `evt_${rand()}`, object: 'event', type: 'charge.refunded', api_version: '2025-01-01', created: Math.floor(Date.now() / 1000), data: { object: { id: `ch_${rand()}`, object: 'charge', payment_intent: pi, refunded: true, amount: pack.priceCents, amount_refunded: pack.priceCents } } };
    const out = await deliver(refund);
    expect(out).toMatchObject({ status: 'flagged' });
    expect((out as { reason: string }).reason).toMatch(/took back 470 of 500 credits \(30 were already spent\)/);
    expect(await getBalance(user.id)).toBe(0);
    expect(await getPurchase(user.id, purchaseId)).toMatchObject({ status: 'refunded' });
  });
});
