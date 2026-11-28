import { z } from 'zod';
import { withApi, parseJson, json, badRequest } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { setTemplateStatus } from '@/server/admin/templates';
import { TEMPLATE_ID_RE } from '@/server/admin/validation';
import { logAdminAction } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Archive / restore / unpublish without changing the definition. */
export const POST = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = (await ctx.params).id;
  if (!TEMPLATE_ID_RE.test(id)) throw badRequest('Invalid template id');
  const { status } = await parseJson(req, z.object({ status: z.enum(['archived', 'published', 'draft']) }));
  const row = await setTemplateStatus(id, status);
  await logAdminAction(admin, 'template.status', { templateId: id, status });
  return json(row);
});
