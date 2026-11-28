import { withApi, json, badRequest } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { discardPendingDraft } from '@/server/admin/templates';
import { TEMPLATE_ID_RE } from '@/server/admin/validation';
import { logAdminAction } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Discard an unpublished draft version saved next to a live template. */
export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const admin = await requireAdmin();
  const id = (await ctx.params).id;
  if (!TEMPLATE_ID_RE.test(id)) throw badRequest('Invalid template id');
  const removed = await discardPendingDraft(id);
  await logAdminAction(admin, 'template.discard_draft', { templateId: id, removed });
  return json({ removed });
});
