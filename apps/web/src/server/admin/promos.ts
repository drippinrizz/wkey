import 'server-only';
import { sql } from '@/server/db';
import { HttpError, badRequest, notFound } from '@/server/http';
import { PromoInput, promoState } from './validation';

export interface AdminPromo {
  id: string;
  code: string;
  description: string;
  kind: 'percent' | 'fixed';
  amount: number;
  minSubtotalCents: number;
  maxRedemptions: number | null;
  redemptions: number;
  perUserLimit: number;
  productIds: string[] | null;
  startsAt: Date | null;
  endsAt: Date | null;
  active: boolean;
  createdAt: Date;
  state: ReturnType<typeof promoState>;
  /** paid orders that used the code */
  orders: number;
  revenueCents: number;
  discountCents: number;
}

type PromoRow = {
  id: string; code: string; description: string; kind: 'percent' | 'fixed'; amount: number; min_subtotal_cents: number; max_redemptions: number | null; redemptions: number;
  per_user_limit: number; product_ids: string[] | null; starts_at: Date | null; ends_at: Date | null; active: boolean; created_at: Date; orders: number; revenue: string; discount: string;
};

function mapPromo(r: PromoRow): AdminPromo {
  const base = {
    id: r.id,
    code: r.code,
    description: r.description,
    kind: r.kind,
    amount: r.amount,
    minSubtotalCents: r.min_subtotal_cents,
    maxRedemptions: r.max_redemptions,
    redemptions: r.redemptions,
    perUserLimit: r.per_user_limit,
    productIds: r.product_ids,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    active: r.active,
    createdAt: r.created_at,
    orders: r.orders,
    revenueCents: Number(r.revenue),
    discountCents: Number(r.discount),
  };
  return { ...base, state: promoState(base) };
}

const PROMO_SELECT = sql`
  select pc.*,
    coalesce(s.orders, 0)::int as orders, coalesce(s.revenue, 0) as revenue, coalesce(s.discount, 0) as discount
  from promo_codes pc
  left join lateral (
    select count(*) as orders, sum(o.total_cents) as revenue, sum(o.discount_cents) as discount
    from orders o where o.promo_code_id = pc.id and o.status in ('paid','fulfilled')
  ) s on true`;

export async function listPromos(): Promise<AdminPromo[]> {
  const rows = await sql<PromoRow[]>`${PROMO_SELECT} order by pc.active desc, pc.created_at desc`;
  return rows.map(mapPromo);
}

export async function getPromo(id: string): Promise<AdminPromo | null> {
  const [row] = await sql<PromoRow[]>`${PROMO_SELECT} where pc.id = ${id}`;
  return row ? mapPromo(row) : null;
}

export async function promoOrders(id: string, limit = 100) {
  return sql<{ id: string; email: string | null; status: string; subtotal_cents: number; discount_cents: number; total_cents: number; created_at: Date }[]>`
    select id, email, status, subtotal_cents, discount_cents, total_cents, created_at from orders where promo_code_id = ${id} order by created_at desc limit ${limit}`;
}

function cols(raw: unknown) {
  const p = PromoInput.parse(raw);
  return {
    code: p.code,
    description: p.description,
    kind: p.kind,
    amount: p.amount,
    min_subtotal_cents: p.minSubtotalCents,
    max_redemptions: p.maxRedemptions,
    per_user_limit: p.perUserLimit,
    product_ids: p.productIds,
    starts_at: p.startsAt ? new Date(p.startsAt) : null,
    ends_at: p.endsAt ? new Date(p.endsAt) : null,
    active: p.active,
  };
}

async function assertProducts(ids: string[] | null) {
  if (!ids?.length) return;
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from products where id in ${sql(ids)}`;
  if (r.n !== ids.length) throw badRequest('Unknown product in restriction', { fieldErrors: { productIds: ['unknown product'] } });
}

function codeConflict(err: unknown): never {
  if ((err as { code?: string })?.code === '23505') throw new HttpError(409, 'conflict', 'That code already exists', { fieldErrors: { code: ['already exists'] } });
  throw err;
}

export async function createPromo(raw: unknown): Promise<{ id: string; code: string }> {
  const c = cols(raw);
  await assertProducts(c.product_ids);
  try {
    const [row] = await sql<{ id: string; code: string }[]>`insert into promo_codes ${sql(c)} returning id, code`;
    return row;
  } catch (e) {
    codeConflict(e);
  }
}

export async function updatePromo(id: string, raw: unknown): Promise<{ id: string }> {
  const c = cols(raw);
  await assertProducts(c.product_ids);
  try {
    const [row] = await sql<{ id: string }[]>`update promo_codes set ${sql(c)} where id = ${id} returning id`;
    if (!row) throw notFound('Promo code');
    return row;
  } catch (e) {
    codeConflict(e);
  }
}

export async function setPromoActive(id: string, active: boolean): Promise<{ id: string; active: boolean }> {
  const [row] = await sql<{ id: string; active: boolean }[]>`update promo_codes set active = ${active} where id = ${id} returning id, active`;
  if (!row) throw notFound('Promo code');
  return row;
}
