import 'server-only';
import { sql } from '@/server/db';
import { mapProduct } from '@/server/catalog';
import type { Product } from '@/server/types';
import { reviewAggregates, type ReviewAggregate } from './reviews';

/** Public reads for the creator marketplace storefront. Published creator products only. */

export interface MarketProduct {
  product: Product;
  creator: { handle: string; storeName: string };
  rating: ReviewAggregate | null;
}

export interface MarketQuery {
  search?: string;
  kind?: string;
  free?: boolean;
  creatorHandle?: string;
  sort?: 'newest' | 'price-asc' | 'price-desc' | 'top';
  limit?: number;
}

export async function listMarketProducts(q: MarketQuery = {}): Promise<MarketProduct[]> {
  const order =
    q.sort === 'price-asc' ? sql`p.price_cents asc` :
    q.sort === 'price-desc' ? sql`p.price_cents desc` :
    q.sort === 'top' ? sql`sales desc, p.published_at desc nulls last` :
    sql`p.published_at desc nulls last, p.created_at desc`;
  const rows = await sql<Record<string, never>[]>`
    select p.*, null as category_slug, null as category_name,
      '{}'::text[] as template_ids, '{}'::uuid[] as bundle_product_ids,
      cp.handle, cp.store_name,
      coalesce((select count(*)::int from creator_earnings ce where ce.product_id = p.id and ce.kind = 'sale'), 0) as sales
    from products p
    join creator_profiles cp on cp.user_id = p.creator_id and cp.status = 'active'
    where p.status = 'published' and p.creator_id is not null
      ${q.kind ? sql`and p.kind = ${q.kind}` : sql``}
      ${q.free === true ? sql`and p.price_cents = 0` : q.free === false ? sql`and p.price_cents > 0` : sql``}
      ${q.creatorHandle ? sql`and cp.handle = ${q.creatorHandle}` : sql``}
      ${q.search ? sql`and (p.name ilike ${'%' + q.search + '%'} or p.tagline ilike ${'%' + q.search + '%'} or p.description ilike ${'%' + q.search + '%'})` : sql``}
    order by ${order}
    limit ${Math.min(q.limit ?? 60, 200)}`;
  const ratings = await reviewAggregates(rows.map((r) => r['id'] as string));
  return rows.map((r) => ({
    product: mapProduct(r as never),
    creator: { handle: r['handle'] as string, storeName: r['store_name'] as string },
    rating: ratings.get(r['id'] as string) ?? null,
  }));
}

/** Deliverable file list for a creator product's detail page (names and sizes only). */
export async function creatorFilesForProduct(productId: string): Promise<{ filename: string; mime: string; bytes: number }[]> {
  const rows = await sql<{ filename: string; mime: string; bytes: string | number }[]>`
    select filename, mime, bytes from product_files
    where product_id = ${productId} and status = 'ready'
    order by created_at`;
  return rows.map((r) => ({ filename: r.filename, mime: r.mime, bytes: Number(r.bytes) }));
}

/** Creator byline + rating for a product detail page (null for first-party products). */
export async function marketExtrasForProduct(productId: string): Promise<{ creator: { handle: string; storeName: string } | null; rating: ReviewAggregate | null }> {
  const [row] = await sql<{ handle: string; store_name: string }[]>`
    select cp.handle, cp.store_name from products p
    join creator_profiles cp on cp.user_id = p.creator_id
    where p.id = ${productId} and p.creator_id is not null`;
  const ratings = await reviewAggregates([productId]);
  return { creator: row ? { handle: row.handle, storeName: row.store_name } : null, rating: ratings.get(productId) ?? null };
}
