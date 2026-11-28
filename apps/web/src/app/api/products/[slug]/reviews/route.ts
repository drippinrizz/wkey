import { withApi, json, parseJson, notFound } from '@/server/http';
import { getUser, requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { getProductBySlug } from '@/server/catalog';
import { ReviewBody, canReview, deleteReview, listReviews, reviewAggregates, upsertReview } from '@/server/market/reviews';

type Ctx = { params: Promise<{ slug: string }> };

export const GET = withApi<Ctx>(async (_req, ctx) => {
  const { slug } = await ctx.params;
  const product = await getProductBySlug(slug);
  if (!product) throw notFound('Product');
  const user = await getUser();
  const [reviews, aggregates, mayReview] = await Promise.all([
    listReviews(product.id, user?.id ?? null),
    reviewAggregates([product.id]),
    user ? canReview(user.id, product.id) : Promise.resolve(false),
  ]);
  return json({ reviews, rating: aggregates.get(product.id) ?? null, canReview: mayReview });
});

export const POST = withApi<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { slug } = await ctx.params;
  await rateLimit(`reviews:${user.id}`, 20, 3600);
  const product = await getProductBySlug(slug);
  if (!product) throw notFound('Product');
  const body = await parseJson(req, ReviewBody, 16 * 1024);
  await upsertReview(user.id, product.id, body);
  return json({ ok: true }, { status: 201 });
});

export const DELETE = withApi<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { slug } = await ctx.params;
  const product = await getProductBySlug(slug);
  if (!product) throw notFound('Product');
  await deleteReview(user.id, product.id);
  return json({ ok: true });
});
