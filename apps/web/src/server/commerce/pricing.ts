import 'server-only';
import { sql } from '@/server/db';
import { getProductsBySlugs } from '@/server/catalog';
import { entitledProductIds } from '@/server/entitlements';
import { badRequest } from '@/server/http';
import type { Product } from '@/server/types';

/**
 * Server-side pricing engine. The DB is the only price source: the client sends slugs, never amounts.
 * All money is integer cents.
 */

export const MAX_CART_ITEMS = 50;
/** Stripe's minimum charge for USD; smaller non-zero totals cannot be collected. */
export const MIN_CHARGE_CENTS = 50;

export interface PricedLine {
  productId: string;
  slug: string;
  name: string;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
  /** already owned (directly, via a bundle, or every item of this bundle is owned) — excluded from totals */
  owned: boolean;
  /** slug of a bundle in the same cart that already includes this product — excluded from totals */
  includedIn: string | null;
  product: Product;
}

export interface PromoResult {
  code: string;
  applied: boolean;
  message: string;
}

export interface Quote {
  lines: PricedLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  currency: string;
  promo: PromoResult | null;
  /** id of the applied promo (server use only) */
  promoCodeId: string | null;
  /** requested slugs that are unknown or not published */
  unavailable: string[];
}

export interface PromoRow {
  id: string;
  code: string;
  kind: 'percent' | 'fixed';
  amount: number;
  min_subtotal_cents: number;
  max_redemptions: number | null;
  redemptions: number;
  per_user_limit: number;
  product_ids: string[] | null;
  starts_at: Date | null;
  ends_at: Date | null;
  active: boolean;
}

/** Lines that are actually being bought (not owned, not already inside a bundle in the cart). */
export function payableLines(q: Pick<Quote, 'lines'>): PricedLine[] {
  return q.lines.filter((l) => !l.owned && !l.includedIn);
}

/**
 * Split `discount` across `amounts` proportionally in integer cents. The rounding remainder goes to
 * the largest line first; no line is ever discounted below 0. The result always sums to
 * min(discount, sum(amounts)).
 */
export function allocateDiscount(amounts: number[], discount: number): number[] {
  const total = amounts.reduce((a, b) => a + b, 0);
  if (total <= 0 || discount <= 0) return amounts.map(() => 0);
  const d = Math.min(Math.floor(discount), total);
  const shares = amounts.map((a) => Math.floor((d * a) / total));
  let rem = d - shares.reduce((a, b) => a + b, 0);
  const order = amounts.map((_, i) => i).sort((x, y) => amounts[y] - amounts[x] || x - y);
  while (rem > 0) {
    for (const i of order) {
      if (rem === 0) break;
      const cap = amounts[i] - shares[i];
      if (cap <= 0) continue;
      const add = Math.min(cap, rem);
      shares[i] += add;
      rem -= add;
    }
  }
  return shares;
}

export function formatCents(cents: number) {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

/**
 * Validate a promo against a cart. Pure (no DB) — `userRedemptions` is the number of the user's
 * paid/fulfilled orders that already used this code (null when the shopper is anonymous).
 */
export function evaluatePromo(
  promo: PromoRow,
  lines: { productId: string; unitPriceCents: number }[],
  ctx: { now: Date; userRedemptions: number | null },
): { ok: true; discountCents: number; perLine: number[]; message: string } | { ok: false; message: string } {
  const code = promo.code.toUpperCase();
  if (!promo.active) return { ok: false, message: `${code} is no longer active.` };
  if (promo.starts_at && promo.starts_at > ctx.now) return { ok: false, message: `${code} isn't active yet.` };
  if (promo.ends_at && promo.ends_at <= ctx.now) return { ok: false, message: `${code} has expired.` };
  if (promo.max_redemptions != null && promo.redemptions >= promo.max_redemptions) {
    return { ok: false, message: `${code} has reached its redemption limit.` };
  }
  if (ctx.userRedemptions != null && promo.per_user_limit > 0 && ctx.userRedemptions >= promo.per_user_limit) {
    return { ok: false, message: promo.per_user_limit === 1 ? `You've already used ${code}.` : `You've used ${code} the maximum number of times.` };
  }
  const subtotal = lines.reduce((a, l) => a + l.unitPriceCents, 0);
  if (subtotal <= 0) return { ok: false, message: `${code} can't be applied to free items.` };
  if (subtotal < promo.min_subtotal_cents) {
    return { ok: false, message: `${code} needs a subtotal of ${formatCents(promo.min_subtotal_cents)} or more.` };
  }
  const restrict = promo.product_ids && promo.product_ids.length ? new Set(promo.product_ids) : null;
  const eligible = lines.map((l) => (l.unitPriceCents > 0 && (!restrict || restrict.has(l.productId)) ? l.unitPriceCents : 0));
  const eligibleSubtotal = eligible.reduce((a, b) => a + b, 0);
  if (eligibleSubtotal <= 0) return { ok: false, message: `${code} doesn't apply to the items in your cart.` };
  const raw = promo.kind === 'percent' ? Math.round((eligibleSubtotal * Math.min(promo.amount, 100)) / 100) : promo.amount;
  const discountCents = Math.max(0, Math.min(raw, eligibleSubtotal));
  const perLine = allocateDiscount(eligible, discountCents);
  const what = promo.kind === 'percent' ? `${promo.amount}% off` : `${formatCents(promo.amount)} off`;
  return { ok: true, discountCents, perLine, message: `${code} applied — ${what}${restrict ? ' eligible items' : ''}.` };
}

export async function findPromo(code: string): Promise<PromoRow | null> {
  const [row] = await sql<PromoRow[]>`
    select id, code::text as code, kind, amount, min_subtotal_cents, max_redemptions, redemptions, per_user_limit,
      product_ids, starts_at, ends_at, active
    from promo_codes where code = ${code}`;
  return row ?? null;
}

export async function userPromoRedemptions(userId: string, promoId: string): Promise<number> {
  const [row] = await sql<{ n: number }[]>`
    select count(*)::int as n from orders
    where user_id = ${userId} and promo_code_id = ${promoId} and status in ('paid', 'fulfilled')`;
  return row?.n ?? 0;
}

export function normalizeSlugs(slugs: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of slugs) {
    const s = String(raw).trim().toLowerCase();
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  if (out.length > MAX_CART_ITEMS) throw badRequest(`A cart can hold at most ${MAX_CART_ITEMS} items.`);
  return out;
}

export function normalizePromoCode(code: string | null | undefined): string | null {
  const c = (code ?? '').replace(/\s+/g, '').toUpperCase();
  return c ? c.slice(0, 40) : null;
}

export async function quote(input: { slugs: string[]; promoCode?: string | null; userId?: string | null; now?: Date }): Promise<Quote> {
  const slugs = normalizeSlugs(input.slugs);
  const now = input.now ?? new Date();
  const products = slugs.length ? await getProductsBySlugs(slugs) : [];
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const unavailable = slugs.filter((s) => !bySlug.has(s));
  const ordered = slugs.map((s) => bySlug.get(s)).filter((p): p is Product => !!p);

  const currencies = new Set(ordered.map((p) => p.currency));
  if (currencies.size > 1) throw badRequest('Items in different currencies cannot be checked out together.');
  const currency = ordered[0]?.currency ?? 'usd';

  const entitled = input.userId ? await entitledProductIds(input.userId) : new Set<string>();
  const isOwned = (p: Product) =>
    entitled.has(p.id) || (p.kind === 'bundle' && p.bundleProductIds.length > 0 && p.bundleProductIds.every((id) => entitled.has(id)));

  // products already contained in a (not-owned) bundle in the same cart are not charged twice
  const coveredBy = new Map<string, string>();
  for (const p of ordered) {
    if (p.kind !== 'bundle' || isOwned(p)) continue;
    for (const child of p.bundleProductIds) if (!coveredBy.has(child)) coveredBy.set(child, p.slug);
  }

  const lines: PricedLine[] = ordered.map((p) => {
    const owned = isOwned(p);
    const includedIn = !owned && p.kind !== 'bundle' ? (coveredBy.get(p.id) ?? null) : null;
    return {
      productId: p.id,
      slug: p.slug,
      name: p.name,
      unitPriceCents: p.priceCents,
      discountCents: 0,
      totalCents: owned || includedIn ? 0 : p.priceCents,
      owned,
      includedIn,
      product: p,
    };
  });

  const payable = payableLines({ lines });
  const subtotalCents = payable.reduce((a, l) => a + l.unitPriceCents, 0);

  let promo: PromoResult | null = null;
  let promoCodeId: string | null = null;
  let discountCents = 0;
  const code = normalizePromoCode(input.promoCode);
  if (code) {
    const row = await findPromo(code);
    if (!row) {
      promo = { code, applied: false, message: `${code} isn't a valid code.` };
    } else if (!payable.length) {
      promo = { code, applied: false, message: `Add something to your cart to use ${code}.` };
    } else {
      const userRedemptions = input.userId ? await userPromoRedemptions(input.userId, row.id) : null;
      const res = evaluatePromo(row, payable, { now, userRedemptions });
      if (res.ok) {
        payable.forEach((l, i) => {
          l.discountCents = res.perLine[i];
          l.totalCents = l.unitPriceCents - res.perLine[i];
        });
        discountCents = res.discountCents;
        promoCodeId = row.id;
        promo = { code, applied: true, message: res.message };
      } else {
        promo = { code, applied: false, message: res.message };
      }
    }
  }

  return {
    lines,
    subtotalCents,
    discountCents,
    totalCents: subtotalCents - discountCents,
    currency,
    promo,
    promoCodeId,
    unavailable,
  };
}

/** Public JSON shape (docs/CONTRACTS.md) — never exposes internal ids beyond productId. */
export function publicQuote(q: Quote) {
  return {
    lines: q.lines.map((l) => ({
      productId: l.productId,
      slug: l.slug,
      name: l.name,
      unitPriceCents: l.unitPriceCents,
      discountCents: l.discountCents,
      totalCents: l.totalCents,
      owned: l.owned,
      includedIn: l.includedIn,
    })),
    subtotalCents: q.subtotalCents,
    discountCents: q.discountCents,
    totalCents: q.totalCents,
    currency: q.currency,
    promo: q.promo,
    unavailable: q.unavailable,
  };
}
