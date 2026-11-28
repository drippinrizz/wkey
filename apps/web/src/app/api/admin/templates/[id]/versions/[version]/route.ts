import { withApi, json, badRequest, notFound } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { getTemplateVersionDefinition } from '@/server/admin/templates';
import { TEMPLATE_ID_RE } from '@/server/admin/validation';

type Ctx = { params: Promise<{ id: string; version: string }> };

/** A stored version's definition (to inspect history or start a new version from it). */
export const GET = withApi<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  const p = await ctx.params;
  const version = Number(p.version);
  if (!TEMPLATE_ID_RE.test(p.id) || !Number.isInteger(version) || version < 1) throw badRequest('Invalid template version');
  const definition = await getTemplateVersionDefinition(p.id, version);
  if (!definition) throw notFound('Template version');
  return json({ id: p.id, version, definition });
});
