import 'server-only';
import { sql } from '@/server/db';
import { getProductsByIds } from '@/server/catalog';
import { ownsProduct } from '@/server/entitlements';
import { storage } from '@/server/storage';
import { forbidden, notFound } from '@/server/http';
import type { Product } from '@/server/types';

/** What a set of products unlocks: the products (bundles expanded), their templates and downloadable files. */

export interface LibraryFile {
  id: string;
  productId: string;
  filename: string;
  mime: string;
  bytes: number;
  version: number;
}

export interface LibraryTemplate {
  id: string;
  name: string;
  kind: string;
  style: string;
  tier: 'free' | 'premium';
  previewUrl: string | null;
  productIds: string[];
}

export interface LibraryProduct {
  product: Product;
  /** bundle this was unlocked through (when not owned directly) */
  viaBundle: { slug: string; name: string } | null;
  acquiredAt: Date | null;
  files: LibraryFile[];
  /** where "Customize" goes */
  openHref: string | null;
}

export interface LibraryExport {
  id: string;
  filename: string;
  mime: string;
  bytes: number;
  width: number | null;
  height: number | null;
  createdAt: Date;
  previewUrl: string;
  downloadUrl: string;
}

export function openHrefFor(p: Pick<Product, 'tool' | 'templateIds' | 'slug'>): string | null {
  if (p.tool === 'widgets') return '/studio/widgets';
  if (p.tool === 'media-kit' && !p.templateIds.length) return '/studio/media-kit';
  if (p.templateIds.length) return `/studio/new?template=${encodeURIComponent(p.templateIds[0])}`;
  return null;
}

async function filesFor(productIds: string[]): Promise<LibraryFile[]> {
  if (!productIds.length) return [];
  // latest version of each filename per product
  const rows = await sql<{ id: string; product_id: string; filename: string; mime: string; bytes: string | number; version: number }[]>`
    select distinct on (product_id, filename) id, product_id, filename, mime, bytes, version
    from product_files where product_id in ${sql(productIds)}
    order by product_id, filename, version desc, created_at desc`;
  return rows.map((r) => ({ id: r.id, productId: r.product_id, filename: r.filename, mime: r.mime, bytes: Number(r.bytes), version: r.version }));
}

async function templatesFor(productIds: string[]): Promise<LibraryTemplate[]> {
  if (!productIds.length) return [];
  const rows = await sql<{ id: string; name: string; kind: string; style: string; tier: 'free' | 'premium'; preview_url: string | null; product_ids: string[] }[]>`
    select t.id, t.name, t.kind, t.style, t.tier, t.preview_url, array_agg(distinct pt.product_id) as product_ids
    from product_templates pt join templates t on t.id = pt.template_id
    where pt.product_id in ${sql(productIds)} and t.status <> 'archived'
    group by t.id
    order by min(t.sort), t.name`;
  return rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, style: r.style, tier: r.tier, previewUrl: r.preview_url, productIds: r.product_ids }));
}

/** Expand bundles: returns the products themselves plus every bundle item. */
async function expandProducts(productIds: string[]): Promise<{ products: Product[]; parentOf: Map<string, Product> }> {
  const top = await getProductsByIds([...new Set(productIds)]);
  const parentOf = new Map<string, Product>();
  const childIds = new Set<string>();
  for (const p of top) {
    for (const c of p.bundleProductIds) {
      if (productIds.includes(c) || childIds.has(c)) continue;
      childIds.add(c);
      parentOf.set(c, p);
    }
  }
  const children = childIds.size ? await getProductsByIds([...childIds]) : [];
  return { products: [...top, ...children], parentOf };
}

export async function unlocksForProducts(productIds: string[]) {
  const { products, parentOf } = await expandProducts(productIds);
  const ids = products.map((p) => p.id);
  const [files, templates] = await Promise.all([filesFor(ids), templatesFor(ids)]);
  const items: LibraryProduct[] = products.map((p) => {
    const parent = parentOf.get(p.id);
    return {
      product: p,
      viaBundle: parent ? { slug: parent.slug, name: parent.name } : null,
      acquiredAt: null,
      files: files.filter((f) => f.productId === p.id),
      openHref: openHrefFor(p),
    };
  });
  return { items, templates, files };
}

export async function getLibrary(userId: string) {
  const direct = await sql<{ product_id: string; created_at: Date }[]>`
    select product_id, created_at from entitlements where user_id = ${userId} and revoked_at is null order by created_at desc`;
  const acquired = new Map(direct.map((d) => [d.product_id, d.created_at]));
  const { items, templates } = await unlocksForProducts(direct.map((d) => d.product_id));
  for (const it of items) it.acquiredAt = acquired.get(it.product.id) ?? null;
  // directly owned first (newest first), bundle contents right after their bundle
  const order = new Map(direct.map((d, i) => [d.product_id, i]));
  const slugToId = new Map(items.map((it) => [it.product.slug, it.product.id]));
  const rank = (it: LibraryProduct) =>
    it.viaBundle ? (order.get(slugToId.get(it.viaBundle.slug) ?? '') ?? 1e6) + 0.5 : (order.get(it.product.id) ?? 1e6);
  items.sort((a, b) => rank(a) - rank(b));

  const [{ n: freeTemplates }] = await sql<{ n: number }[]>`select count(*)::int as n from templates where tier = 'free' and status = 'published'`;
  const exports = await recentExports(userId);
  return { items, templates: templates.filter((t) => t.tier === 'premium'), freeTemplates, exports };
}

export async function recentExports(userId: string, limit = 12): Promise<LibraryExport[]> {
  const rows = await sql<{ id: string; storage_key: string; filename: string | null; mime: string; bytes: string | number; width: number | null; height: number | null; created_at: Date }[]>`
    select id, storage_key, filename, mime, bytes, width, height, created_at from user_assets
    where user_id = ${userId} and kind = 'export' and status = 'ready'
    order by created_at desc limit ${limit}`;
  if (!rows.length) return [];
  const s = storage();
  return Promise.all(
    rows.map(async (r) => {
      const filename = r.filename || `wkeyclub-export-${r.id.slice(0, 8)}.${r.mime.split('/')[1] ?? 'png'}`;
      const [previewUrl, downloadUrl] = await Promise.all([
        s.downloadUrl(r.storage_key, { ttlSeconds: 600, filename, inline: true }),
        s.downloadUrl(r.storage_key, { ttlSeconds: 600, filename }),
      ]);
      return { id: r.id, filename, mime: r.mime, bytes: Number(r.bytes), width: r.width, height: r.height, createdAt: r.created_at, previewUrl, downloadUrl };
    }),
  );
}

/** Signed download for a product file — requires an active entitlement to the file's product (directly or via bundle). */
export async function productFileDownloadUrl(userId: string, fileId: string): Promise<string> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fileId)) throw notFound('File');
  const [file] = await sql<{ product_id: string; storage_key: string; filename: string }[]>`
    select product_id, storage_key, filename from product_files where id = ${fileId}`;
  if (!file) throw notFound('File');
  if (!(await ownsProduct(userId, file.product_id))) throw forbidden('You need to own this product to download its files');
  return storage().downloadUrl(file.storage_key, { ttlSeconds: 600, filename: file.filename });
}
