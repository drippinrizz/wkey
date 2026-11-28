import 'server-only';
import { z } from 'zod';
import { sql } from '@/server/db';
import { badRequest, notFound, HttpError } from '@/server/http';

/**
 * Creator (seller) profiles for the marketplace. Any signed-in user can open a store;
 * individual listings are gated by admin review (see listings.ts / admin/market.ts).
 */

export interface SellerProfile {
  userId: string;
  handle: string;
  storeName: string;
  bio: string;
  status: 'pending' | 'active' | 'suspended' | 'rejected';
  commissionBps: number;
  payoutEmail: string | null;
  createdAt: Date;
}

const HANDLE_RE = /^[a-z0-9-]{3,30}$/;
const RESERVED_HANDLES = new Set(['admin', 'wkeyclub', 'support', 'shop', 'market', 'studio', 'official', 'staff', 'mod']);

export const SellerBody = z.object({
  handle: z.string().trim().toLowerCase().regex(HANDLE_RE, '3–30 chars: lowercase letters, numbers, dashes'),
  storeName: z.string().trim().min(2).max(60),
  bio: z.string().trim().max(1000).default(''),
  payoutEmail: z.email().max(200).nullish(),
});

export const SellerPatchBody = SellerBody.partial();

type Row = {
  user_id: string;
  handle: string;
  store_name: string;
  bio: string;
  status: SellerProfile['status'];
  commission_bps: number;
  payout_email: string | null;
  created_at: Date;
};

function map(r: Row): SellerProfile {
  return {
    userId: r.user_id,
    handle: r.handle,
    storeName: r.store_name,
    bio: r.bio,
    status: r.status,
    commissionBps: r.commission_bps,
    payoutEmail: r.payout_email,
    createdAt: r.created_at,
  };
}

export async function getSeller(userId: string): Promise<SellerProfile | null> {
  const [row] = await sql<Row[]>`select * from creator_profiles where user_id = ${userId}`;
  return row ? map(row) : null;
}

export async function requireActiveSeller(userId: string): Promise<SellerProfile> {
  const seller = await getSeller(userId);
  if (!seller) throw new HttpError(403, 'not_a_seller', 'Open your creator store first');
  if (seller.status === 'pending') throw new HttpError(403, 'seller_pending', 'Your store application is still being reviewed.');
  if (seller.status === 'rejected') throw new HttpError(403, 'seller_rejected', 'Your store application was not approved. Update it and reapply.');
  if (seller.status !== 'active') throw new HttpError(403, 'seller_suspended', 'Your store is suspended. Contact support.');
  return seller;
}

/**
 * Apply to sell: creates the store as a `pending` application, then the AI mod screens it
 * (clean → active immediately; violations → rejected; suspicious → a moderator decides).
 */
export async function becomeSeller(userId: string, body: z.infer<typeof SellerBody>): Promise<SellerProfile> {
  if (RESERVED_HANDLES.has(body.handle)) throw badRequest('That handle is reserved');
  const existing = await getSeller(userId);
  if (existing) return existing;
  try {
    await sql`
      insert into creator_profiles (user_id, handle, store_name, bio, payout_email, status)
      values (${userId}, ${body.handle}, ${body.storeName}, ${body.bio}, ${body.payoutEmail ?? null}, 'pending')`;
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw badRequest('That handle is taken');
    throw err;
  }
  const { screenCreatorApplication } = await import('./ai-mod');
  await screenCreatorApplication(userId);
  return (await getSeller(userId))!;
}

export async function updateSeller(userId: string, patch: z.infer<typeof SellerPatchBody>): Promise<SellerProfile> {
  const seller = await getSeller(userId);
  if (!seller) throw notFound('Store');
  if (seller.status === 'suspended') throw new HttpError(403, 'seller_suspended', 'Your store is suspended. Contact support.');
  if (patch.handle && RESERVED_HANDLES.has(patch.handle)) throw badRequest('That handle is reserved');
  try {
    const [row] = await sql<Row[]>`
      update creator_profiles set
        handle = ${patch.handle ?? seller.handle},
        store_name = ${patch.storeName ?? seller.storeName},
        bio = ${patch.bio ?? seller.bio},
        payout_email = ${patch.payoutEmail === undefined ? seller.payoutEmail : patch.payoutEmail},
        status = ${seller.status === 'rejected' ? 'pending' : seller.status}
      where user_id = ${userId}
      returning *`;
    // a rejected application that was edited goes back through screening
    if (seller.status === 'rejected') {
      const { screenCreatorApplication } = await import('./ai-mod');
      await screenCreatorApplication(userId);
      return (await getSeller(userId))!;
    }
    return map(row);
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw badRequest('That handle is taken');
    throw err;
  }
}

/** Public storefront header (active sellers only). */
export async function getSellerByHandle(handle: string): Promise<SellerProfile | null> {
  if (!HANDLE_RE.test(handle)) return null;
  const [row] = await sql<Row[]>`select * from creator_profiles where handle = ${handle} and status = 'active'`;
  return row ? map(row) : null;
}

/** Store names for product cards/detail, keyed by creator user id. */
export async function sellerNames(creatorIds: string[]): Promise<Map<string, { handle: string; storeName: string }>> {
  const ids = [...new Set(creatorIds)].filter(Boolean);
  if (!ids.length) return new Map();
  const rows = await sql<{ user_id: string; handle: string; store_name: string }[]>`
    select user_id, handle, store_name from creator_profiles where user_id in ${sql(ids)}`;
  return new Map(rows.map((r) => [r.user_id, { handle: r.handle, storeName: r.store_name }]));
}
