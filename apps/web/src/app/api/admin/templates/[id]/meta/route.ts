import { z } from 'zod';
import { withApi, parseJson, json, badRequest } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { setTemplateMeta } from '@/server/admin/templates';
import { SafeUrl, TEMPLATE_ID_RE } from '@/server/admin/validation';
import { logAdminAction } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Catalog metadata that is not part of the definition: sort order and preview image. */
export const PATCH = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = (await ctx.params).id;
  if (!TEMPLATE_ID_RE.test(id)) throw badRequest('Invalid template id');
  const meta = await parseJson(req, z.object({ sort: z.number().int().min(-100000).max(100000).optional(), previewUrl: SafeUrl.nullable().optional() }));
  await setTemplateMeta(id, meta);
  await logAdminAction(admin, 'template.meta', { templateId: id, ...meta });
  return json({ ok: true });
});
