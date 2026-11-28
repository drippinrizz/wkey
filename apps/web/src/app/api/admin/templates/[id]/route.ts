import { z } from 'zod';
import { withApi, parseJson, json, notFound, badRequest } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { TEMPLATE_BODY_LIMIT, getAdminTemplate, saveTemplate } from '@/server/admin/templates';
import { TEMPLATE_ID_RE } from '@/server/admin/validation';
import { logAdminAction } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

async function idParam(ctx: Ctx) {
  const id = (await ctx.params).id;
  if (!TEMPLATE_ID_RE.test(id)) throw badRequest('Invalid template id');
  return id;
}

export const GET = withApi<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  const t = await getAdminTemplate(await idParam(ctx));
  if (!t) throw notFound('Template');
  return json(t);
});

/** Save a draft / publish a new version of an existing template (JSON id must match the URL). */
export const PUT = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = await idParam(ctx);
  const body = await parseJson(req, z.object({ definition: z.unknown(), action: z.enum(['draft', 'publish']) }), TEMPLATE_BODY_LIMIT);
  const res = await saveTemplate(body.definition, { action: body.action, adminId: admin.id, expectedId: id });
  await logAdminAction(admin, `template.${body.action}`, { templateId: id, version: res.version, pending: res.pending });
  return json(res);
});
