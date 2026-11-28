import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { PromoInput } from '@/server/admin/validation';
import { createPromo, listPromos } from '@/server/admin/promos';
import { logAdminAction } from '@/server/admin/audit';

export const GET = withApi(async () => {
  await requireAdmin();
  return json({ promos: await listPromos() });
});

export const POST = withApi(async (req) => {
  const admin = await requireAdmin();
  const input = await parseJson(req, PromoInput);
  const row = await createPromo(input);
  await logAdminAction(admin, 'promo.create', { promoId: row.id, code: row.code, kind: input.kind, amount: input.amount });
  return json(row, { status: 201 });
});
