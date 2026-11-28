import 'server-only';
import { z } from 'zod';
import { sql } from '@/server/db';
import { badRequest, forbidden, notFound } from '@/server/http';

/** Verified-purchase reviews. One per user per product; buying (or claiming free) is the gate. */

export const ReviewBody = z.object({
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().max(2000).default(''),
});

export interface ProductReview {
  id: string;
  rating: number;
  body: string;
  authorName: string;
  createdAt: Date;
  mine: boolean;
}

export interface ReviewAggregate {
  average: number;
  count: number;
}

export async function reviewAggregates(productIds: string[]): Promise<Map<string, ReviewAggregate>> {
  const ids = [...new Set(productIds)];
  if (!ids.length) return new Map();
  const rows = await sql<{ product_id: string; average: string; count: number }[]>`
    select product_id, avg(rating)::numeric(3,2) as average, count(*)::int as count
    from product_reviews where product_id in ${sql(ids)} group by product_id`;
  return new Map(rows.map((r) => [r.product_id, { average: Number(r.average), count: r.count }]));
}

export async function listReviews(productId: string, viewerId: string | null, limit = 25): Promise<ProductReview[]> {
  const rows = await sql<{ id: string; rating: number; body: string; user_id: string; display_name: string | null; email: string | null; created_at: Date }[]>`
    select r.id, r.rating, r.body, r.user_id, pr.display_name, pr.email, r.created_at
    from product_reviews r
    left join profiles pr on pr.id = r.user_id
    where r.product_id = ${productId}
    order by r.created_at desc limit ${Math.min(limit, 100)}`;
  return rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    body: r.body,
    authorName: r.display_name || (r.email ? r.email.split('@')[0] : 'Buyer'),
    createdAt: r.created_at,
    mine: viewerId !== null && r.user_id === viewerId,
  }));
}

/** Can this user review this product? (owns it, didn't make it) */
export async function canReview(userId: string, productId: string): Promise<boolean> {
  const [row] = await sql<{ owns: boolean; own_product: boolean }[]>`
    select
      exists (select 1 from entitlements e where e.user_id = ${userId} and e.product_id = ${productId} and e.revoked_at is null) as owns,
      exists (select 1 from products p where p.id = ${productId} and p.creator_id = ${userId}) as own_product`;
  return !!row && row.owns && !row.own_product;
}

export async function upsertReview(userId: string, productId: string, body: z.infer<typeof ReviewBody>): Promise<void> {
  const [product] = await sql<{ id: string; creator_id: string | null }[]>`select id, creator_id from products where id = ${productId}`;
  if (!product) throw notFound('Product');
  if (product.creator_id === userId) throw forbidden('You cannot review your own asset');
  if (!(await canReview(userId, productId))) throw badRequest('Only buyers can review this product');
  await sql`
    insert into product_reviews (product_id, user_id, rating, body)
    values (${productId}, ${userId}, ${body.rating}, ${body.body})
    on conflict (product_id, user_id) do update set rating = excluded.rating, body = excluded.body`;
}

export async function deleteReview(userId: string, productId: string): Promise<void> {
  await sql`delete from product_reviews where product_id = ${productId} and user_id = ${userId}`;
}
