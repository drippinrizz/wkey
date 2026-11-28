import 'server-only';
import { sql } from '@/server/db';
import { HttpError, notFound } from '@/server/http';
import { CategoryInput } from './validation';

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  parentId: string | null;
  sort: number;
  seoTitle: string | null;
  seoDescription: string | null;
  products: number;
  published: number;
}

export async function listAdminCategories(): Promise<AdminCategory[]> {
  const rows = await sql<{
    id: string; slug: string; name: string; tagline: string; description: string; parent_id: string | null; sort: number; seo_title: string | null; seo_description: string | null; products: number; published: number;
  }[]>`
    select c.*,
      (select count(*) from products p where p.category_id = c.id)::int as products,
      (select count(*) from products p where p.category_id = c.id and p.status = 'published')::int as published
    from categories c order by c.sort, c.name`;
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline,
    description: r.description,
    parentId: r.parent_id,
    sort: r.sort,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    products: r.products,
    published: r.published,
  }));
}

function cols(raw: unknown) {
  const c = CategoryInput.parse(raw);
  return { slug: c.slug, name: c.name, tagline: c.tagline, description: c.description, parent_id: c.parentId, sort: c.sort, seo_title: c.seoTitle, seo_description: c.seoDescription };
}

function slugConflict(err: unknown): never {
  if ((err as { code?: string })?.code === '23505') throw new HttpError(409, 'conflict', 'That slug is already used by another category', { fieldErrors: { slug: ['already in use'] } });
  throw err;
}

export async function createCategory(raw: unknown): Promise<{ id: string }> {
  const c = cols(raw);
  try {
    const [row] = await sql<{ id: string }[]>`insert into categories ${sql(c)} returning id`;
    return row;
  } catch (e) {
    slugConflict(e);
  }
}

export async function updateCategory(id: string, raw: unknown): Promise<{ id: string }> {
  const c = cols(raw);
  if (c.parent_id === id) throw new HttpError(400, 'bad_request', 'A category cannot be its own parent');
  try {
    const [row] = await sql<{ id: string }[]>`update categories set ${sql(c)} where id = ${id} returning id`;
    if (!row) throw notFound('Category');
    return row;
  } catch (e) {
    slugConflict(e);
  }
}

/** Products in a deleted category become uncategorized (FK on delete set null). */
export async function deleteCategory(id: string): Promise<{ detachedProducts: number }> {
  const [n] = await sql<{ n: number }[]>`select count(*)::int as n from products where category_id = ${id}`;
  const res = await sql`delete from categories where id = ${id}`;
  if (!res.count) throw notFound('Category');
  return { detachedProducts: n.n };
}
