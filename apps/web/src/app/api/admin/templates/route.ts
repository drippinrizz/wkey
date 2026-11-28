import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { TEMPLATE_BODY_LIMIT, listAdminTemplates, saveTemplate } from '@/server/admin/templates';
import { logAdminAction } from '@/server/admin/audit';

export const GET = withApi(async (req) => {
  await requireAdmin();
  const p = req.nextUrl.searchParams;
  return json({ templates: await listAdminTemplates({ status: p.get('status') ?? undefined, kind: p.get('kind') ?? undefined, q: p.get('q')?.slice(0, 100) ?? undefined }) });
});

/** Create a NEW template (409 if the JSON id exists): { definition, action: 'draft' | 'publish' }. */
export const POST = withApi(async (req) => {
  const admin = await requireAdmin();
  const body = await parseJson(req, z.object({ definition: z.unknown(), action: z.enum(['draft', 'publish']) }), TEMPLATE_BODY_LIMIT);
  const res = await saveTemplate(body.definition, { action: body.action, adminId: admin.id, createOnly: true });
  await logAdminAction(admin, `template.${body.action}`, { templateId: res.id, version: res.version, pending: res.pending, created: res.created });
  return json(res, { status: res.created ? 201 : 200 });
});
