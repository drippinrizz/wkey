import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { CategoryInput } from '@/server/admin/validation';
import { createCategory, listAdminCategories } from '@/server/admin/categories';
import { logAdminAction } from '@/server/admin/audit';

export const GET = withApi(async () => {
  await requireAdmin();
  return json({ categories: await listAdminCategories() });
});

export const POST = withApi(async (req) => {
  const admin = await requireAdmin();
  const input = await parseJson(req, CategoryInput);
  const row = await createCategory(input);
  await logAdminAction(admin, 'category.create', { categoryId: row.id, slug: input.slug });
  return json(row, { status: 201 });
});
