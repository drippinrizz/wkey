import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { allocateDiscount, evaluatePromo, quote, type PromoRow } from '@/server/commerce/pricing';
import { HttpError } from '@/server/http';
import { fulfillOrder } from '@/server/commerce/fulfill';
import { createCheckout } from '@/server/commerce/checkout';
import { grant, makeProduct, makePromo, makeUser } from './commerce-fixtures';

afterAll(async () => {
  await sql.end();
});

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('allocateDiscount', () => {
  it('splits proportionally and always sums exactly', () => {
    expect(allocateDiscount([1000, 2000, 3000], 600)).toEqual([100, 200, 300]);
    const r = allocateDiscount([999, 1499, 333], 457);
    expect(sum(r)).toBe(457);
    // remainder goes to the largest line
    expect(allocateDiscount([100, 100, 101], 2)).toEqual([0, 0, 2]);
    for (let i = 0; i < 300; i++) {
      const lines = Array.from({ length: 1 + (i % 7) }, (_, k) => 1 + ((i * 7919 + k * 104729) % 5000));
      const d = (i * 37) % (sum(lines) + 50);
      const out = allocateDiscount(lines, d);
      expect(sum(out)).toBe(Math.min(d, sum(lines)));
      out.forEach((x, k) => {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(lines[k]);
      });
    }
  });
  it('never discounts a line below zero even when shares round badly', () => {
    expect(allocateDiscount([1, 1, 1], 2)).toEqual([1, 1, 0]);
    expect(allocateDiscount([500, 0], 900)).toEqual([500, 0]);
    expect(allocateDiscount([], 100)).toEqual([]);
  });
});

const basePromo = (o: Partial<PromoRow> = {}): PromoRow => ({
  id: 'x',
  code: 'TEST',
  kind: 'percent',
  amount: 20,
  min_subtotal_cents: 0,
  max_redemptions: null,
  redemptions: 0,
  per_user_limit: 1,
  product_ids: null,
  starts_at: null,
  ends_at: null,
  active: true,
  ...o,
});
const now = new Date('2026-11-28T12:00:00Z');
const cart = [
  { productId: 'a', unitPriceCents: 1500 },
  { productId: 'b', unitPriceCents: 999 },
];

describe('evaluatePromo', () => {
  it('percent and fixed', () => {
    const pct = evaluatePromo(basePromo(), cart, { now, userRedemptions: 0 });
    expect(pct.ok && pct.discountCents).toBe(Math.round(2499 * 0.2));
    expect(pct.ok && sum(pct.perLine)).toBe(500);
    const fixed = evaluatePromo(basePromo({ kind: 'fixed', amount: 500 }), cart, { now, userRedemptions: 0 });
    // 500 × 1500/2499 = 300.1 → 300, 500 × 999/2499 = 199.9 → 199, remainder 1¢ → largest line
    expect(fixed.ok && fixed.perLine).toEqual([301, 199]);
    const huge = evaluatePromo(basePromo({ kind: 'fixed', amount: 100000 }), cart, { now, userRedemptions: 0 });
    expect(huge.ok && huge.discountCents).toBe(2499);
  });
  it('rejects inactive / not started / expired / maxed / per-user / min subtotal', () => {
    const msg = (p: Partial<PromoRow>, userRedemptions: number | null = 0) => {
      const r = evaluatePromo(basePromo(p), cart, { now, userRedemptions });
      expect(r.ok).toBe(false);
      return r.message;
    };
    expect(msg({ active: false })).toMatch(/no longer active/);
    expect(msg({ starts_at: new Date('2026-12-01') })).toMatch(/isn't active yet/);
    expect(msg({ ends_at: new Date('2026-11-01') })).toMatch(/expired/);
    expect(msg({ max_redemptions: 5, redemptions: 5 })).toMatch(/redemption limit/);
    expect(msg({ per_user_limit: 1 }, 1)).toMatch(/already used/);
    expect(msg({ min_subtotal_cents: 3000 })).toMatch(/\$30 or more/);
    // anonymous quotes skip the per-user check (enforced again at checkout with a user)
    expect(evaluatePromo(basePromo(), cart, { now, userRedemptions: null }).ok).toBe(true);
  });
  it('restricts to listed products', () => {
    const r = evaluatePromo(basePromo({ product_ids: ['b'], kind: 'fixed', amount: 2000 }), cart, { now, userRedemptions: 0 });
    expect(r.ok && r.perLine).toEqual([0, 999]);
    expect(evaluatePromo(basePromo({ product_ids: ['zzz'] }), cart, { now, userRedemptions: 0 }).ok).toBe(false);
  });
});

describe('quote (DB)', () => {
  it('prices from the DB, dedupes and reports unavailable slugs', async () => {
    const a = await makeProduct({ priceCents: 1500 });
    const b = await makeProduct({ priceCents: 900 });
    const draft = await makeProduct({ priceCents: 100, status: 'draft' });
    const q = await quote({ slugs: [a.slug, b.slug, a.slug.toUpperCase(), draft.slug, 'nope-' + a.slug] });
    expect(q.lines.map((l) => l.slug)).toEqual([a.slug, b.slug]);
    expect(q.subtotalCents).toBe(2400);
    expect(q.totalCents).toBe(2400);
    expect(q.unavailable.sort()).toEqual([draft.slug, 'nope-' + a.slug].sort());
  });

  it('rejects more than 50 distinct items', async () => {
    await expect(quote({ slugs: Array.from({ length: 51 }, (_, i) => `s-${i}`) })).rejects.toBeInstanceOf(HttpError);
  });

  it('applies a promo across lines exactly and explains invalid codes', async () => {
    const a = await makeProduct({ priceCents: 1999 });
    const b = await makeProduct({ priceCents: 1001 });
    const code = await makePromo({ kind: 'percent', amount: 15 });
    const q = await quote({ slugs: [a.slug, b.slug], promoCode: ` ${code.toLowerCase()} ` });
    expect(q.promo).toMatchObject({ code, applied: true });
    expect(q.discountCents).toBe(450);
    expect(sum(q.lines.map((l) => l.discountCents))).toBe(450);
    expect(sum(q.lines.map((l) => l.totalCents))).toBe(q.totalCents);
    expect(q.totalCents).toBe(3000 - 450);

    const bad = await quote({ slugs: [a.slug], promoCode: 'DOESNOTEXIST' });
    expect(bad.promo).toMatchObject({ applied: false });
    expect(bad.promo!.message).toMatch(/isn't a valid code/);
    expect(bad.totalCents).toBe(1999);

    const min = await makePromo({ kind: 'fixed', amount: 500, min_subtotal_cents: 5000 });
    expect((await quote({ slugs: [a.slug], promoCode: min })).promo!.message).toMatch(/\$50 or more/);
    const expired = await makePromo({ ends_at: new Date(Date.now() - 1000) });
    expect((await quote({ slugs: [a.slug], promoCode: expired })).promo!.message).toMatch(/expired/);
    const restricted = await makePromo({ product_ids: [b.id], kind: 'fixed', amount: 300 });
    const rq = await quote({ slugs: [a.slug, b.slug], promoCode: restricted });
    expect(rq.lines.find((l) => l.slug === b.slug)!.discountCents).toBe(300);
    expect(rq.lines.find((l) => l.slug === a.slug)!.discountCents).toBe(0);
  });

  it('enforces per-user limits from paid orders', async () => {
    const user = await makeUser();
    const a = await makeProduct({ priceCents: 2000 });
    const b = await makeProduct({ priceCents: 2000 });
    const code = await makePromo({ per_user_limit: 1 });
    const res = await createCheckout({ user, items: [a.slug], promoCode: code }, { payments: { provider: 'dev', createSession: async () => ({ url: '/x', sessionId: null }) } });
    // a pending order does not count…
    expect((await quote({ slugs: [b.slug], promoCode: code, userId: user.id })).promo!.applied).toBe(true);
    await fulfillOrder(res.orderId, { provider: 'dev' });
    // …a fulfilled one does
    const q = await quote({ slugs: [b.slug], promoCode: code, userId: user.id });
    expect(q.promo).toMatchObject({ applied: false });
    expect(q.promo!.message).toMatch(/already used/);
    const [{ redemptions }] = await sql<{ redemptions: number }[]>`select redemptions from promo_codes where code = ${code}`;
    expect(redemptions).toBe(1);
  });

  it('flags owned products (directly, via bundle, or fully-owned bundles) and excludes them from totals', async () => {
    const user = await makeUser();
    const a = await makeProduct({ priceCents: 1000 });
    const b = await makeProduct({ priceCents: 1200 });
    const c = await makeProduct({ priceCents: 800 });
    const bundleAB = await makeProduct({ priceCents: 1800, kind: 'bundle', bundleOf: [a.id, b.id] });
    const bundleBC = await makeProduct({ priceCents: 1500, kind: 'bundle', bundleOf: [b.id, c.id] });
    await grant(user.id, a.id);
    await grant(user.id, b.id);

    const q = await quote({ slugs: [a.slug, bundleAB.slug, bundleBC.slug, c.slug], userId: user.id });
    const line = (slug: string) => q.lines.find((l) => l.slug === slug)!;
    expect(line(a.slug)).toMatchObject({ owned: true, totalCents: 0 });
    expect(line(bundleAB.slug)).toMatchObject({ owned: true, totalCents: 0 });
    // partially owned bundle is still sold whole; c is inside it, so not charged twice
    expect(line(bundleBC.slug)).toMatchObject({ owned: false, totalCents: 1500 });
    expect(line(c.slug)).toMatchObject({ owned: false, includedIn: bundleBC.slug, totalCents: 0 });
    expect(q.subtotalCents).toBe(1500);
    expect(q.totalCents).toBe(1500);

    // owning the bundle makes its items owned
    const user2 = await makeUser();
    await grant(user2.id, bundleBC.id);
    const q2 = await quote({ slugs: [c.slug, b.slug, a.slug], userId: user2.id });
    expect(q2.lines.map((l) => l.owned)).toEqual([true, true, false]);
    expect(q2.totalCents).toBe(1000);
  });
});
