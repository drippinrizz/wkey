import 'server-only';
import { cache } from 'react';
import { sql } from './db';
import type { Category, Product } from './types';

/**
 * Public catalog reads. Only `published` rows are returned unless `includeDrafts`.
 * Shared contract — storefront, studio and admin all read through here.
 */

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category_id: string | null;
  category_slug: string | null;
  category_name: string | null;
  kind: Product['kind'];
  style: string | null;
  price_cents: number;
  compare_at_cents: number | null;
  currency: string;
  is_free: boolean;
  status: Product['status'];
  featured: boolean;
  sort: number;
  platforms: string[];
  included: string[];
  media: Product['media'];
  tool: Product['tool'];
  install_guide: string | null;
  license_type: Product['licenseType'];
  seo_title: string | null;
  seo_description: string | null;
  template_ids: string[] | null;
  bundle_product_ids: string[] | null;
  created_at: Date;
  updated_at: Date;
};

export function mapProduct(r: ProductRow): Product {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline,
    description: r.description,
    categoryId: r.category_id,
    categorySlug: r.category_slug,
    categoryName: r.category_name,
    kind: r.kind,
    style: r.style,
    priceCents: r.price_cents,
    compareAtCents: r.compare_at_cents,
    currency: r.currency,
    isFree: r.is_free,
    status: r.status,
    featured: r.featured,
    sort: r.sort,
    platforms: r.platforms ?? [],
    included: r.included ?? [],
    media: r.media ?? [],
    tool: r.tool,
    installGuide: r.install_guide,
    licenseType: r.license_type,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    templateIds: r.template_ids ?? [],
    bundleProductIds: r.bundle_product_ids ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const PRODUCT_SELECT = sql`
  select p.*, c.slug as category_slug, c.name as category_name,
    coalesce((select array_agg(pt.template_id order by pt.template_id) from product_templates pt where pt.product_id = p.id), '{}') as template_ids,
    coalesce((select array_agg(bi.product_id) from bundle_items bi where bi.bundle_id = p.id), '{}') as bundle_product_ids
  from products p
  left join categories c on c.id = p.category_id`;

export interface ProductQuery {
  category?: string;
  style?: string;
  kind?: string;
  free?: boolean;
  featured?: boolean;
  search?: string;
  sort?: 'featured' | 'newest' | 'price-asc' | 'price-desc';
  limit?: number;
  includeDrafts?: boolean;
}

export async function listProducts(q: ProductQuery = {}): Promise<Product[]> {
  const order =
    q.sort === 'newest'
      ? sql`p.published_at desc nulls last, p.created_at desc`
      : q.sort === 'price-asc'
        ? sql`p.price_cents asc, p.sort asc`
        : q.sort === 'price-desc'
          ? sql`p.price_cents desc, p.sort asc`
          : sql`p.featured desc, p.sort asc, p.created_at desc`;
  const rows = await sql<ProductRow[]>`
    ${PRODUCT_SELECT}
    where ${q.includeDrafts ? sql`true` : sql`p.status = 'published'`}
      and p.creator_id is null -- the first-party shop; creator listings live in /market
      ${q.category ? sql`and c.slug = ${q.category}` : sql``}
      ${q.style ? sql`and p.style = ${q.style}` : sql``}
      ${q.kind ? sql`and p.kind = ${q.kind}` : sql``}
      ${q.free === true ? sql`and p.price_cents = 0` : q.free === false ? sql`and p.price_cents > 0` : sql``}
      ${q.featured ? sql`and p.featured` : sql``}
      ${q.search ? sql`and (p.name ilike ${'%' + q.search + '%'} or p.tagline ilike ${'%' + q.search + '%'})` : sql``}
    order by ${order}
    limit ${Math.min(q.limit ?? 200, 500)}`;
  return rows.map(mapProduct);
}

export const getProductBySlug = cache(async (slug: string, includeDrafts = false): Promise<Product | null> => {
  const [row] = await sql<ProductRow[]>`${PRODUCT_SELECT} where p.slug = ${slug} ${includeDrafts ? sql`` : sql`and p.status = 'published'`}`;
  return row ? mapProduct(row) : null;
});

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  if (!ids.length) return [];
  const rows = await sql<ProductRow[]>`${PRODUCT_SELECT} where p.id in ${sql(ids)}`;
  return rows.map(mapProduct);
}

export async function getProductsBySlugs(slugs: string[]): Promise<Product[]> {
  if (!slugs.length) return [];
  const rows = await sql<ProductRow[]>`${PRODUCT_SELECT} where p.slug in ${sql(slugs)} and p.status = 'published'`;
  return rows.map(mapProduct);
}

/** Published products that unlock a template (for "Unlock" CTAs in the studio). */
export async function productsForTemplate(templateId: string): Promise<Product[]> {
  const rows = await sql<ProductRow[]>`
    ${PRODUCT_SELECT}
    where p.status = 'published' and (
      p.id in (select product_id from product_templates where template_id = ${templateId})
      or p.id in (select bi.bundle_id from bundle_items bi join product_templates pt on pt.product_id = bi.product_id where pt.template_id = ${templateId})
    )
    order by p.price_cents asc`;
  return rows.map(mapProduct);
}

type CategoryRow = { id: string; slug: string; name: string; tagline: string; description: string; sort: number; seo_title: string | null; seo_description: string | null };

export const listCategories = cache(async (): Promise<Category[]> => {
  const rows = await sql<CategoryRow[]>`select * from categories order by sort asc, name asc`;
  return rows.map((r) => ({ id: r.id, slug: r.slug, name: r.name, tagline: r.tagline, description: r.description, sort: r.sort, seoTitle: r.seo_title, seoDescription: r.seo_description }));
});

export async function getCategory(slug: string): Promise<Category | null> {
  return (await listCategories()).find((c) => c.slug === slug) ?? null;
}
