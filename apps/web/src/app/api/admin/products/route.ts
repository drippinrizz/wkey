import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { ProductInput } from '@/server/admin/validation';
import { createProduct, listAdminProducts } from '@/server/admin/products';
import { logAdminAction } from '@/server/admin/audit';

export const GET = withApi(async (req) => {
  await requireAdmin();
  const p = req.nextUrl.searchParams;
  const rows = await listAdminProducts({
    status: p.get('status') ?? undefined,
    kind: p.get('kind') ?? undefined,
    category: p.get('category') ?? undefined,
    q: p.get('q')?.slice(0, 100) ?? undefined,
  });
  return json({ products: rows });
});

export const POST = withApi(async (req) => {
  const admin = await requireAdmin();
  const input = await parseJson(req, ProductInput);
  const { id } = await createProduct(input);
  await logAdminAction(admin, 'product.create', { productId: id, slug: input.slug, status: input.status, priceCents: input.priceCents });
  return json({ id }, { status: 201 });
});
