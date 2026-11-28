import { withApi, json, parseJson, notFound } from '@/server/http';
import { requireUser } from '@/server/auth';
import { getProductBySlug } from '@/server/catalog';
import { ReportBody, fileReport } from '@/server/market/reports';

type Ctx = { params: Promise<{ slug: string }> };

export const POST = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { slug } = await ctx.params;
  const product = await getProductBySlug(slug);
  if (!product) throw notFound('Product');
  const body = await parseJson(req, ReportBody, 16 * 1024);
  return json(await fileReport(user.id, product.id, body), { status: 201 });
});
