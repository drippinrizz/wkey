import 'server-only';
import crypto from 'node:crypto';
import { sql, type Tx } from '@/server/db';
import { HttpError, badRequest, notFound } from '@/server/http';
import { storage } from '@/server/storage';
import { signToken, verifyToken } from '@/server/crypto';
import { mapProduct } from '@/server/catalog';
import type { Product } from '@/server/types';
import { ProductInput, safeFilename, type ProductInput as ProductInputT } from './validation';

/** Admin product management (drafts included). Writes are validated with ProductInput. */

export interface AdminProductRow {
  id: string;
  slug: string;
  name: string;
  kind: string;
  status: string;
  featured: boolean;
  sort: number;
  priceCents: number;
  compareAtCents: number | null;
  categoryName: string | null;
  style: string | null;
  templates: number;
  files: number;
  bundleItems: number;
  units30d: number;
  revenue30dCents: number;
  updatedAt: Date;
  publishedAt: Date | null;
}

export interface ProductFilters {
  status?: string;
  category?: string;
  kind?: string;
  q?: string;
  featured?: boolean;
}

export async function listAdminProducts(f: ProductFilters = {}): Promise<AdminProductRow[]> {
  const like = f.q ? `%${f.q.replace(/[%_\\]/g, (m) => '\\' + m)}%` : null;
  const rows = await sql<{
    id: string; slug: string; name: string; kind: string; status: string; featured: boolean; sort: number; price_cents: number; compare_at_cents: number | null;
    category_name: string | null; style: string | null; templates: number; files: number; bundle_items: number; units: number; revenue: string; updated_at: Date; published_at: Date | null;
  }[]>`
    select p.id, p.slug, p.name, p.kind, p.status, p.featured, p.sort, p.price_cents, p.compare_at_cents, c.name as category_name, p.style,
      (select count(*) from product_templates pt where pt.product_id = p.id)::int as templates,
      (select count(*) from product_files pf where pf.product_id = p.id)::int as files,
      (select count(*) from bundle_items bi where bi.bundle_id = p.id)::int as bundle_items,
      coalesce(s.units, 0)::int as units, coalesce(s.revenue, 0) as revenue,
      p.updated_at, p.published_at
    from products p
    left join categories c on c.id = p.category_id
    left join lateral (
      select count(*) as units, sum(oi.total_cents) as revenue from order_items oi join orders o on o.id = oi.order_id
      where oi.product_id = p.id and o.status in ('paid','fulfilled') and coalesce(o.paid_at, o.created_at) >= now() - interval '30 days'
    ) s on true
    where true
      ${f.status ? sql`and p.status = ${f.status}` : sql``}
      ${f.category ? (f.category === 'none' ? sql`and p.category_id is null` : sql`and c.slug = ${f.category}`) : sql``}
      ${f.kind ? sql`and p.kind = ${f.kind}` : sql``}
      ${f.featured ? sql`and p.featured` : sql``}
      ${like ? sql`and (p.name ilike ${like} or p.slug ilike ${like} or p.tagline ilike ${like})` : sql``}
    order by p.featured desc, p.sort asc, p.created_at desc
    limit 500`;
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    kind: r.kind,
    status: r.status,
    featured: r.featured,
    sort: r.sort,
    priceCents: r.price_cents,
    compareAtCents: r.compare_at_cents,
    categoryName: r.category_name,
    style: r.style,
    templates: r.templates,
    files: r.files,
    bundleItems: r.bundle_items,
    units30d: r.units,
    revenue30dCents: Number(r.revenue),
    updatedAt: r.updated_at,
    publishedAt: r.published_at,
  }));
}

export interface ProductFile {
  id: string;
  filename: string;
  mime: string;
  bytes: number;
  version: number;
  storageKey: string;
  createdAt: Date;
}

export interface AdminProductDetail {
  product: Product & { membershipIncluded: boolean; publishedAt: Date | null };
  files: ProductFile[];
  stats: { units: number; revenueCents: number; entitlements: number };
}

export async function getAdminProduct(id: string): Promise<AdminProductDetail | null> {
  const [row] = await sql`
    select p.*, c.slug as category_slug, c.name as category_name,
      coalesce((select array_agg(pt.template_id order by pt.template_id) from product_templates pt where pt.product_id = p.id), '{}') as template_ids,
      coalesce((select array_agg(bi.product_id) from bundle_items bi where bi.bundle_id = p.id), '{}') as bundle_product_ids
    from products p left join categories c on c.id = p.category_id
    where p.id = ${id}`;
  if (!row) return null;
  const files = await listProductFiles(id);
  const [stats] = await sql<{ units: number; revenue: string; ents: number }[]>`
    select
      (select count(*) from order_items oi join orders o on o.id = oi.order_id where oi.product_id = ${id} and o.status in ('paid','fulfilled'))::int as units,
      (select coalesce(sum(oi.total_cents), 0) from order_items oi join orders o on o.id = oi.order_id where oi.product_id = ${id} and o.status in ('paid','fulfilled')) as revenue,
      (select count(*) from entitlements e where e.product_id = ${id} and e.revoked_at is null)::int as ents`;
  return {
    product: { ...mapProduct(row as never), membershipIncluded: row.membership_included as boolean, publishedAt: (row.published_at as Date | null) ?? null },
    files,
    stats: { units: stats.units, revenueCents: Number(stats.revenue), entitlements: stats.ents },
  };
}

function conflictOnSlug(err: unknown): never {
  if (err && typeof err === 'object' && (err as { code?: string }).code === '23505') {
    throw new HttpError(409, 'conflict', 'That slug is already used by another product', { fieldErrors: { slug: ['already in use'] } });
  }
  throw err;
}

async function assertRelations(tx: Tx, productId: string | null, input: ProductInputT) {
  if (input.templateIds.length) {
    const found = await tx<{ id: string }[]>`select id from templates where id in ${tx(input.templateIds)}`;
    const missing = input.templateIds.filter((t) => !found.some((f) => f.id === t));
    if (missing.length) throw badRequest(`Unknown template(s): ${missing.join(', ')}`, { fieldErrors: { templateIds: ['unknown template'] } });
  }
  if (input.bundleProductIds.length) {
    if (productId && input.bundleProductIds.includes(productId)) throw badRequest('A bundle cannot include itself', { fieldErrors: { bundleProductIds: ['cannot include itself'] } });
    const found = await tx<{ id: string; kind: string }[]>`select id, kind from products where id in ${tx(input.bundleProductIds)}`;
    if (found.length !== input.bundleProductIds.length) throw badRequest('Unknown bundle product(s)', { fieldErrors: { bundleProductIds: ['unknown product'] } });
    // entitlements expand bundles one level only, so nested bundles would silently grant nothing
    if (found.some((f) => f.kind === 'bundle')) throw badRequest('Bundles cannot contain other bundles', { fieldErrors: { bundleProductIds: ['nested bundle'] } });
  }
  if (input.categoryId) {
    const [c] = await tx`select 1 from categories where id = ${input.categoryId}`;
    if (!c) throw badRequest('Unknown category', { fieldErrors: { categoryId: ['unknown category'] } });
  }
}

async function writeRelations(tx: Tx, productId: string, input: ProductInputT) {
  await tx`delete from product_templates where product_id = ${productId}`;
  if (input.templateIds.length) {
    await tx`insert into product_templates ${tx(input.templateIds.map((t) => ({ product_id: productId, template_id: t })))}`;
  }
  await tx`delete from bundle_items where bundle_id = ${productId}`;
  if (input.kind === 'bundle' && input.bundleProductIds.length) {
    await tx`insert into bundle_items ${tx(input.bundleProductIds.map((p) => ({ bundle_id: productId, product_id: p })))}`;
  }
}

function columns(input: ProductInputT) {
  return {
    slug: input.slug,
    name: input.name,
    tagline: input.tagline,
    description: input.description,
    category_id: input.categoryId,
    kind: input.kind,
    style: input.style,
    price_cents: input.priceCents,
    compare_at_cents: input.compareAtCents,
    status: input.status,
    featured: input.featured,
    sort: input.sort,
    platforms: input.platforms,
    included: input.included,
    tool: input.tool,
    install_guide: input.installGuide,
    license_type: input.licenseType,
    membership_included: input.membershipIncluded,
    seo_title: input.seoTitle,
    seo_description: input.seoDescription,
  };
}

export async function createProduct(raw: unknown): Promise<{ id: string }> {
  const input = ProductInput.parse(raw);
  try {
    return await sql.begin(async (tx) => {
      await assertRelations(tx, null, input);
      const cols = { ...columns(input), media: tx.json(input.media as never), published_at: input.status === 'published' ? new Date() : null };
      const [created] = await tx<{ id: string }[]>`insert into products ${tx(cols as never)} returning id`;
      await writeRelations(tx, created.id, input);
      return { id: created.id };
    });
  } catch (err) {
    conflictOnSlug(err);
  }
}

export async function updateProduct(id: string, raw: unknown): Promise<{ id: string }> {
  const input = ProductInput.parse(raw);
  try {
    return await sql.begin(async (tx) => {
      const [existing] = await tx<{ id: string; published_at: Date | null }[]>`select id, published_at from products where id = ${id} for update`;
      if (!existing) throw notFound('Product');
      await assertRelations(tx, id, input);
      const publishedAt = input.status === 'published' && !existing.published_at ? new Date() : existing.published_at;
      await tx`update products set ${tx({ ...columns(input), media: tx.json(input.media as never), published_at: publishedAt } as never)} where id = ${id}`;
      await writeRelations(tx, id, input);
      return { id };
    });
  } catch (err) {
    conflictOnSlug(err);
  }
}

export async function quickUpdateProduct(id: string, patch: { featured?: boolean; sort?: number; status?: 'draft' | 'published' | 'archived' }) {
  const [row] = await sql<{ id: string; featured: boolean; sort: number; status: string }[]>`
    update products set
      featured = coalesce(${patch.featured ?? null}::boolean, featured),
      sort = coalesce(${patch.sort ?? null}::int, sort),
      status = coalesce(${patch.status ?? null}::text, status),
      published_at = case when coalesce(${patch.status ?? null}::text, status) = 'published' then coalesce(published_at, now()) else published_at end
    where id = ${id}
    returning id, featured, sort, status`;
  if (!row) throw notFound('Product');
  if (patch.status === 'published') {
    const [b] = await sql<{ kind: string; n: number }[]>`select kind, (select count(*) from bundle_items where bundle_id = ${id})::int as n from products where id = ${id}`;
    if (b.kind === 'bundle' && b.n === 0) {
      await sql`update products set status = 'draft' where id = ${id}`;
      throw badRequest('A published bundle needs at least one included product');
    }
  }
  return row;
}

async function uniqueSlug(base: string): Promise<string> {
  const stem = base.replace(/-copy(-\d+)?$/, '').slice(0, 70);
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? `${stem}-copy` : `${stem}-copy-${i}`;
    const [hit] = await sql`select 1 from products where slug = ${slug}`;
    if (!hit) return slug;
  }
  return `${stem}-${crypto.randomBytes(3).toString('hex')}`;
}

/** Copy a product as a draft (templates + bundle items; files are not copied). */
export async function duplicateProduct(id: string): Promise<{ id: string; slug: string }> {
  const [src] = await sql`select * from products where id = ${id}`;
  if (!src) throw notFound('Product');
  const slug = await uniqueSlug(src.slug as string);
  return sql.begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into products (slug, name, tagline, description, category_id, kind, style, price_cents, compare_at_cents, currency, status, featured, sort,
        platforms, included, media, tool, install_guide, license_type, membership_included, seo_title, seo_description)
      select ${slug}, name || ' (copy)', tagline, description, category_id, kind, style, price_cents, compare_at_cents, currency, 'draft', false, sort,
        platforms, included, media, tool, install_guide, license_type, membership_included, seo_title, seo_description
      from products where id = ${id}
      returning id`;
    await tx`insert into product_templates (product_id, template_id) select ${row.id}, template_id from product_templates where product_id = ${id}`;
    await tx`insert into bundle_items (bundle_id, product_id) select ${row.id}, product_id from bundle_items where bundle_id = ${id}`;
    return { id: row.id, slug };
  });
}

/** Hard delete only for products nobody bought; otherwise archive. */
export async function deleteProduct(id: string): Promise<void> {
  const [use] = await sql<{ items: number; ents: number }[]>`
    select (select count(*) from order_items where product_id = ${id})::int as items,
           (select count(*) from entitlements where product_id = ${id})::int as ents`;
  if (use.items || use.ents) throw new HttpError(409, 'conflict', 'This product has orders or entitlements — archive it instead');
  const files = await listProductFiles(id);
  const res = await sql`delete from products where id = ${id}`;
  if (!res.count) throw notFound('Product');
  for (const f of files) await storage().delete(f.storageKey).catch(() => {});
}

/** Sum of the included products' prices (to show the bundle saving). */
export async function bundleSummary(ids: string[]): Promise<{ sumCents: number; count: number }> {
  if (!ids.length) return { sumCents: 0, count: 0 };
  const [r] = await sql<{ s: string; n: number }[]>`select coalesce(sum(price_cents), 0) as s, count(*)::int as n from products where id in ${sql(ids)}`;
  return { sumCents: Number(r.s), count: r.n };
}

/* ------------------------------------------------------------------ files */

export async function listProductFiles(productId: string): Promise<ProductFile[]> {
  const rows = await sql<{ id: string; filename: string; mime: string; bytes: string; version: number; storage_key: string; created_at: Date }[]>`
    select id, filename, mime, bytes, version, storage_key, created_at from product_files where product_id = ${productId} order by filename, version desc`;
  return rows.map((r) => ({ id: r.id, filename: r.filename, mime: r.mime, bytes: Number(r.bytes), version: r.version, storageKey: r.storage_key, createdAt: r.created_at }));
}

export const MAX_PRODUCT_FILE_BYTES = 500 * 1024 * 1024;
const TICKET_PURPOSE = 'admin-product-file';

/** Step 1: presigned PUT for products/<productId>/<fileId>/<safe-filename>. */
export async function createFileUpload(productId: string, file: { filename: string; contentType: string; bytes: number }) {
  const [p] = await sql`select 1 from products where id = ${productId}`;
  if (!p) throw notFound('Product');
  if (file.bytes > MAX_PRODUCT_FILE_BYTES) throw badRequest('File too large (max 500 MB)');
  const fileId = crypto.randomUUID();
  const filename = safeFilename(file.filename);
  const key = `products/${productId}/${fileId}/${filename}`;
  const uploadUrl = await storage().uploadUrl(key, file.contentType, 30 * 60);
  const ticket = signToken({ pid: productId, fid: fileId, key, fn: filename, ct: file.contentType }, TICKET_PURPOSE, 60 * 60);
  return { fileId, key, uploadUrl, ticket, contentType: file.contentType };
}

/** Step 2: verify the object exists (storage().head) and record it. */
export async function completeFileUpload(productId: string, ticket: string): Promise<ProductFile> {
  const t = verifyToken<{ pid: string; fid: string; key: string; fn: string; ct: string }>(ticket, TICKET_PURPOSE);
  if (!t || t.pid !== productId) throw badRequest('Upload ticket invalid or expired');
  const head = await storage().head(t.key);
  if (!head) throw badRequest('Upload not found in storage — the PUT did not complete');
  const [row] = await sql<{ id: string; filename: string; mime: string; bytes: string; version: number; storage_key: string; created_at: Date }[]>`
    insert into product_files (id, product_id, storage_key, filename, mime, bytes, version)
    values (${t.fid}, ${productId}, ${t.key}, ${t.fn}, ${head.contentType ?? t.ct}, ${head.bytes},
      (select coalesce(max(version), 0) + 1 from product_files where product_id = ${productId} and filename = ${t.fn}))
    on conflict (id) do update set bytes = excluded.bytes
    returning id, filename, mime, bytes, version, storage_key, created_at`;
  return { id: row.id, filename: row.filename, mime: row.mime, bytes: Number(row.bytes), version: row.version, storageKey: row.storage_key, createdAt: row.created_at };
}

export async function deleteProductFile(productId: string, fileId: string): Promise<void> {
  const [row] = await sql<{ storage_key: string }[]>`delete from product_files where id = ${fileId} and product_id = ${productId} returning storage_key`;
  if (!row) throw notFound('File');
  await storage().delete(row.storage_key).catch(() => {});
}

export async function productFileDownloadUrl(productId: string, fileId: string): Promise<string> {
  const [row] = await sql<{ storage_key: string; filename: string }[]>`select storage_key, filename from product_files where id = ${fileId} and product_id = ${productId}`;
  if (!row) throw notFound('File');
  return storage().downloadUrl(row.storage_key, { filename: row.filename, ttlSeconds: 300 });
}

/* ------------------------------------------------------------------ pickers */

export async function productOptions(): Promise<{ id: string; name: string; slug: string; kind: string; priceCents: number; status: string }[]> {
  const rows = await sql<{ id: string; name: string; slug: string; kind: string; price_cents: number; status: string }[]>`
    select id, name, slug, kind, price_cents, status from products where status <> 'archived' order by name`;
  return rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, kind: r.kind, priceCents: r.price_cents, status: r.status }));
}
