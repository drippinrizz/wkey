import { withApi, json, notFound } from '@/server/http';
import { getUser } from '@/server/auth';
import { loadStudioTemplate, templateAccess } from '@/server/studio/common';

/** Template definition for the editor + entitlement state. Public (anonymous drafts use it). */
export const GET = withApi<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params;
  const v = Number(req.nextUrl.searchParams.get('version'));
  const user = await getUser().catch(() => null);
  const st = await loadStudioTemplate(id, { version: Number.isInteger(v) && v > 0 ? v : undefined, user, allowArchived: !!user });
  if (!st) throw notFound('Template');
  const access = await templateAccess(user?.id ?? null, id, st.tier);
  return json({ template: st.template, tier: st.tier, ...access }, { headers: { 'Cache-Control': 'private, max-age=0, must-revalidate' } });
});
