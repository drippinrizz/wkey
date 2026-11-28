import 'server-only';
import { sql } from '@/server/db';
import { getProductBySlug } from '@/server/catalog';
import { ownsProduct } from '@/server/entitlements';
import { HttpError, notFound } from '@/server/http';
import { fulfillInTx, trackFulfilment } from './fulfill';

/**
 * Claim a free product: published + price 0 only. Idempotent — claiming something already owned is a
 * no-op. Creates a zero-total `provider: 'free'` order so the claim shows in purchase history.
 */
export async function claimFreeProduct(user: { id: string; email: string | null }, slug: string): Promise<{ orderId: string | null; alreadyOwned: boolean }> {
  const product = await getProductBySlug(slug.trim().toLowerCase());
  if (!product) throw notFound('Product');
  if (product.priceCents !== 0) throw new HttpError(402, 'payment_required', `${product.name} isn't free — add it to your cart to buy it.`);
  if (await ownsProduct(user.id, product.id)) return { orderId: null, alreadyOwned: true };

  const result = await sql.begin(async (tx) => {
    // serialize concurrent claims of the same product by the same user (double-clicks)
    await tx`select pg_advisory_xact_lock(hashtext(${`claim:${user.id}:${product.id}`}))`;
    const [existing] = await tx`select 1 from entitlements where user_id = ${user.id} and product_id = ${product.id} and revoked_at is null`;
    if (existing) return null;
    const [order] = await tx<{ id: string }[]>`
      insert into orders (user_id, email, status, provider, currency, subtotal_cents, discount_cents, total_cents)
      values (${user.id}, ${user.email}, 'pending', 'free', ${product.currency}, 0, 0, 0)
      returning id`;
    await tx`
      insert into order_items (order_id, product_id, name, unit_price_cents, discount_cents, total_cents)
      values (${order.id}, ${product.id}, ${product.name}, 0, 0, 0)`;
    return fulfillInTx(tx, order.id, { provider: 'free' });
  });
  if (!result) return { orderId: null, alreadyOwned: true };
  await trackFulfilment(result, 'free');
  return { orderId: result.order.id, alreadyOwned: false };
}
