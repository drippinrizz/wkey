import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { CategoryInput } from '@/server/admin/validation';
import { deleteCategory, updateCategory } from '@/server/admin/categories';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const input = await parseJson(req, CategoryInput);
  await updateCategory(id, input);
  await logAdminAction(admin, 'category.update', { categoryId: id, slug: input.slug });
  return json({ id });
});

/** Products in the category become uncategorized. */
export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const res = await deleteCategory(id);
  await logAdminAction(admin, 'category.delete', { categoryId: id, ...res });
  return json(res);
});
