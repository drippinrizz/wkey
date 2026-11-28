import { z } from 'zod';
import { withApi, parseJson, json, notFound } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { PromoInput } from '@/server/admin/validation';
import { getPromo, setPromoActive, updatePromo } from '@/server/admin/promos';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  const promo = await getPromo(uuidParam((await ctx.params).id));
  if (!promo) throw notFound('Promo code');
  return json(promo);
});

export const PUT = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const input = await parseJson(req, PromoInput);
  await updatePromo(id, input);
  await logAdminAction(admin, 'promo.update', { promoId: id, code: input.code, active: input.active });
  return json({ id });
});

/** Activate / deactivate only. */
export const PATCH = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const { active } = await parseJson(req, z.object({ active: z.boolean() }));
  const row = await setPromoActive(id, active);
  await logAdminAction(admin, active ? 'promo.activate' : 'promo.deactivate', { promoId: id });
  return json(row);
});
