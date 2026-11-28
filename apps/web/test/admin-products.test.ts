import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { HttpError } from '@/server/http';
import { ProductInput, parseDollars, centsToDollarInput, safeFilename, SafeUrl, CategoryInput } from '@/server/admin/validation';
import { createProduct, deleteProduct, duplicateProduct, getAdminProduct, quickUpdateProduct, updateProduct, createFileUpload, completeFileUpload, deleteProductFile } from '@/server/admin/products';
import { createCategory, deleteCategory, updateCategory } from '@/server/admin/categories';
import { storage } from '@/server/storage';
import { cleanup, makeProduct, tag } from './admin-helpers';

const products: string[] = [];
afterAll(async () => {
  await cleanup({ products });
  await sql.end();
});

const base = (over: Record<string, unknown> = {}) => ({ slug: `admin-test-${tag()}`, name: 'Test product', kind: 'template_pack', priceCents: 1900, status: 'draft', ...over });

describe('product input validation', () => {
  it('parses dollars to cents', () => {
    expect(parseDollars('19')).toBe(1900);
    expect(parseDollars('$19.9')).toBe(1990);
    expect(parseDollars('1,299.99')).toBe(129999);
    expect(parseDollars('')).toBeNull();
    expect(parseDollars('abc')).toBeNaN();
    expect(parseDollars('1.999')).toBeNaN();
    expect(centsToDollarInput(1990)).toBe('19.90');
  });

  it('rejects bad slugs, compare-at ≤ price and non-bundle items', () => {
    expect(ProductInput.safeParse(base({ slug: 'Bad Slug' })).success).toBe(false);
    expect(ProductInput.safeParse(base({ slug: 'double--dash' })).success).toBe(false);
    expect(ProductInput.safeParse(base({ compareAtCents: 1900 })).success).toBe(false);
    expect(ProductInput.safeParse(base({ compareAtCents: 2900 })).success).toBe(true);
    expect(ProductInput.safeParse(base({ bundleProductIds: [crypto.randomUUID()] })).success).toBe(false);
    expect(ProductInput.safeParse(base({ kind: 'bundle', status: 'published', bundleProductIds: [] })).success).toBe(false);
    expect(ProductInput.safeParse(base({ installGuide: 'Not A Slug' })).success).toBe(false);
  });

  it('only allows site paths or https media (no javascript:)', () => {
    expect(SafeUrl.safeParse('/previews/x.webp').success).toBe(true);
    expect(SafeUrl.safeParse('https://cdn.example.com/a.png').success).toBe(true);
    expect(SafeUrl.safeParse('javascript:alert(1)').success).toBe(false);
    expect(SafeUrl.safeParse('//evil.com/x.png').success).toBe(false);
    expect(SafeUrl.safeParse('http://insecure.com/x.png').success).toBe(false);
  });

  it('sanitizes storage filenames', () => {
    expect(safeFilename('../../etc/passwd')).toBe('passwd');
    expect(safeFilename('My Pack (v2).zip')).toBe('My-Pack-v2-.zip');
    expect(safeFilename('...')).toBe('file');
  });
});

describe('product persistence', () => {
  it('creates, updates (published_at kept), relates templates and rejects duplicate slugs', async () => {
    const input = ProductInput.parse(base({ media: [{ url: '/previews/a.webp', alt: 'a', kind: 'image' }], platforms: ['twitch'], included: ['one', 'two'] }));
    const { id } = await createProduct(input);
    products.push(id);
    let d = (await getAdminProduct(id))!;
    expect(d.product.status).toBe('draft');
    expect(d.product.publishedAt).toBeNull();
    expect(d.product.media[0].url).toBe('/previews/a.webp');
    expect(d.product.included).toEqual(['one', 'two']);

    await updateProduct(id, { ...input, status: 'published' });
    d = (await getAdminProduct(id))!;
    const firstPublished = d.product.publishedAt;
    expect(firstPublished).not.toBeNull();
    await updateProduct(id, { ...input, status: 'draft' });
    await updateProduct(id, { ...input, status: 'published' });
    expect((await getAdminProduct(id))!.product.publishedAt?.getTime()).toBe(firstPublished!.getTime());

    const other = await makeProduct();
    products.push(other.id);
    await expect(updateProduct(id, { ...input, slug: other.slug })).rejects.toMatchObject({ status: 409 });
    await expect(createProduct({ ...input, templateIds: ['does-not-exist-tpl'] })).rejects.toBeInstanceOf(HttpError);
  });

  it('bundles: no self, no nested bundles; quick toggles; duplicate; delete guard', async () => {
    const a = await makeProduct({ priceCents: 1000 });
    const b = await makeProduct({ priceCents: 2000 });
    products.push(a.id, b.id);
    const bundleIn = ProductInput.parse(base({ kind: 'bundle', status: 'published', priceCents: 2500, bundleProductIds: [a.id, b.id] }));
    const { id: bundleId } = await createProduct(bundleIn);
    products.push(bundleId);
    expect((await getAdminProduct(bundleId))!.product.bundleProductIds.sort()).toEqual([a.id, b.id].sort());
    await expect(updateProduct(bundleId, { ...bundleIn, bundleProductIds: [bundleId] })).rejects.toBeInstanceOf(HttpError);
    const nested = ProductInput.parse(base({ kind: 'bundle', status: 'draft', bundleProductIds: [bundleId] }));
    await expect(createProduct(nested)).rejects.toMatchObject({ status: 400 });

    const q = await quickUpdateProduct(a.id, { featured: true, sort: -5 });
    expect(q).toMatchObject({ featured: true, sort: -5 });

    const copy = await duplicateProduct(bundleId);
    products.push(copy.id);
    const cd = (await getAdminProduct(copy.id))!;
    expect(cd.product.status).toBe('draft');
    expect(cd.product.slug).toMatch(/-copy/);
    expect(cd.product.bundleProductIds).toHaveLength(2);

    // delete: allowed without orders, refused with
    await deleteProduct(copy.id);
    expect(await getAdminProduct(copy.id)).toBeNull();
    const [u] = await sql<{ id: string }[]>`insert into auth.users (email) values (${`admin-test-${tag()}@test.dev`}) returning id`;
    await sql`insert into entitlements (user_id, product_id, source) values (${u.id}, ${a.id}, 'grant')`;
    await expect(deleteProduct(a.id)).rejects.toMatchObject({ status: 409 });
    await sql`delete from auth.users where id = ${u.id}`;
  });

  it('records uploaded files only after storage().head() confirms them', async () => {
    const p = await makeProduct();
    products.push(p.id);
    const up = await createFileUpload(p.id, { filename: '../My Pack.zip', contentType: 'application/zip', bytes: 5 });
    expect(up.key).toBe(`products/${p.id}/${up.fileId}/My-Pack.zip`);
    await expect(completeFileUpload(p.id, up.ticket)).rejects.toMatchObject({ status: 400 }); // nothing uploaded yet
    await storage().put(up.key, Buffer.from('hello'), 'application/zip');
    const f = await completeFileUpload(p.id, up.ticket);
    expect(f).toMatchObject({ filename: 'My-Pack.zip', bytes: 5, version: 1 });
    await expect(completeFileUpload(crypto.randomUUID(), up.ticket)).rejects.toMatchObject({ status: 400 }); // ticket bound to product
    await deleteProductFile(p.id, f.id);
    expect(await storage().head(up.key)).toBeNull();
  });
});

describe('categories', () => {
  it('validates, creates, updates and deletes (products detach)', async () => {
    expect(CategoryInput.safeParse({ slug: 'UPPER', name: 'x' }).success).toBe(false);
    const slug = `admin-cat-${tag()}`;
    const { id } = await createCategory({ slug, name: 'Cat' });
    await expect(createCategory({ slug, name: 'Dup' })).rejects.toMatchObject({ status: 409 });
    await updateCategory(id, { slug, name: 'Cat 2', seoTitle: '' });
    const [row] = await sql`select name, seo_title from categories where id = ${id}`;
    expect(row).toMatchObject({ name: 'Cat 2', seo_title: null });
    const p = await makeProduct();
    products.push(p.id);
    await sql`update products set category_id = ${id} where id = ${p.id}`;
    expect(await deleteCategory(id)).toEqual({ detachedProducts: 1 });
    const [pr] = await sql`select category_id from products where id = ${p.id}`;
    expect(pr.category_id).toBeNull();
  });
});
