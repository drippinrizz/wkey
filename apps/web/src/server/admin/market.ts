import 'server-only';
import { z } from 'zod';
import { sql } from '@/server/db';
import { badRequest, notFound, HttpError } from '@/server/http';
import type { SessionUser } from '@/server/auth';
import { applyListingDecision, latestReviews, recordHumanDecision, screenCreatorApplication, type ModerationReviewRow } from '@/server/market/ai-mod';
import { logAdminAction } from './audit';

/** Admin side of the creator marketplace: review queue, reports, payouts, creator refunds. */

export const DecideBody = z.object({
  productId: z.uuid(),
  decision: z.enum(['approved', 'rejected', 'delisted']),
  reason: z.string().trim().max(1000).optional(),
});

export const ResolveReportBody = z.object({
  reportId: z.uuid(),
  status: z.enum(['investigating', 'resolved', 'dismissed']),
  notes: z.string().trim().max(2000).optional(),
});

export const UpdatePayoutBody = z.object({
  payoutId: z.uuid(),
  status: z.enum(['paid', 'failed']),
  note: z.string().trim().max(500).optional(),
});

export interface QueueItem {
  id: string;
  slug: string;
  name: string;
  kind: string;
  priceCents: number;
  media: { url: string; alt: string }[];
  description: string;
  licenseType: string;
  reviewStatus: string;
  rejectionReason: string | null;
  submittedAt: Date | null;
  createdAt: Date;
  creator: { id: string; handle: string; storeName: string; listings: number; sales: number };
  files: { id: string; filename: string; mime: string; bytes: number }[];
  ai: ModerationReviewRow | null;
}

export async function reviewQueue(status: 'pending_review' | 'rejected' | 'approved' | 'delisted' = 'pending_review'): Promise<QueueItem[]> {
  const rows = await sql<Record<string, never>[]>`
    select p.id, p.slug, p.name, p.kind, p.price_cents, p.media, p.description, p.license_type,
      p.review_status, p.rejection_reason, p.submitted_at, p.created_at,
      cp.user_id as creator_id, cp.handle, cp.store_name,
      (select count(*)::int from products x where x.creator_id = p.creator_id) as creator_listings,
      (select count(*)::int from creator_earnings ce where ce.creator_id = p.creator_id and ce.kind = 'sale') as creator_sales
    from products p
    join creator_profiles cp on cp.user_id = p.creator_id
    where p.review_status = ${status}
    order by p.submitted_at asc nulls last, p.created_at asc
    limit 100`;
  const ids = rows.map((r) => r['id'] as string);
  const [files, reviews] = await Promise.all([
    ids.length
      ? sql<{ id: string; product_id: string; filename: string; mime: string; bytes: string | number }[]>`
          select id, product_id, filename, mime, bytes from product_files where product_id in ${sql(ids)} and status = 'ready' order by created_at`
      : Promise.resolve([]),
    latestReviews('listing', ids),
  ]);
  return rows.map((r) => ({
    id: r['id'],
    slug: r['slug'],
    name: r['name'],
    kind: r['kind'],
    priceCents: r['price_cents'],
    media: r['media'] ?? [],
    description: r['description'],
    licenseType: r['license_type'],
    reviewStatus: r['review_status'],
    rejectionReason: r['rejection_reason'],
    submittedAt: r['submitted_at'],
    createdAt: r['created_at'],
    creator: { id: r['creator_id'], handle: r['handle'], storeName: r['store_name'], listings: r['creator_listings'], sales: r['creator_sales'] },
    files: files.filter((f) => f.product_id === (r['id'] as string)).map((f) => ({ id: f.id, filename: f.filename, mime: f.mime, bytes: Number(f.bytes) })),
    ai: reviews.get(r['id'] as string) ?? null,
  }));
}

export async function decideListing(admin: SessionUser, body: z.infer<typeof DecideBody>): Promise<void> {
  const [p] = await sql<{ id: string; review_status: string; creator_id: string | null }[]>`
    select id, review_status, creator_id from products where id = ${body.productId}`;
  if (!p || !p.creator_id) throw notFound('Listing');

  if (body.decision === 'approved') {
    if (p.review_status !== 'pending_review') throw badRequest('Only submitted listings can be approved');
  } else if (body.decision === 'rejected') {
    if (p.review_status !== 'pending_review') throw badRequest('Only submitted listings can be rejected');
    if (!body.reason?.trim()) throw badRequest('Give the creator a reason');
  } else if (p.review_status !== 'approved') {
    throw badRequest('Only live listings can be delisted');
  }
  await applyListingDecision(body.productId, body.decision, body.reason);
  await recordHumanDecision('listing', body.productId, admin.id, body.decision === 'delisted' ? 'rejected' : body.decision, body.reason ?? '');
  await logAdminAction(admin, `market_${body.decision}`, { productId: body.productId, reason: body.reason });
}

// ---------------------------------------------------------------- creator applications

export const CreatorDecideBody = z.object({
  userId: z.uuid(),
  decision: z.enum(['approved', 'rejected', 'suspended', 'reinstated']),
  reason: z.string().trim().max(1000).optional(),
});

export interface CreatorApplication {
  userId: string;
  handle: string;
  storeName: string;
  bio: string;
  status: string;
  email: string | null;
  createdAt: Date;
  listings: number;
  ai: ModerationReviewRow | null;
}

export async function listCreatorApplications(status: 'pending' | 'active' | 'suspended' | 'rejected' = 'pending'): Promise<CreatorApplication[]> {
  const rows = await sql<Record<string, never>[]>`
    select cp.user_id, cp.handle, cp.store_name, cp.bio, cp.status, cp.created_at, p.email,
      (select count(*)::int from products x where x.creator_id = cp.user_id) as listings
    from creator_profiles cp
    left join profiles p on p.id = cp.user_id
    where cp.status = ${status}
    order by cp.created_at asc
    limit 200`;
  const reviews = await latestReviews('creator_application', rows.map((r) => r['user_id'] as string));
  return rows.map((r) => ({
    userId: r['user_id'],
    handle: r['handle'],
    storeName: r['store_name'],
    bio: r['bio'],
    status: r['status'],
    email: r['email'],
    createdAt: r['created_at'],
    listings: r['listings'],
    ai: reviews.get(r['user_id'] as string) ?? null,
  }));
}

export async function decideCreatorApplication(admin: SessionUser, body: z.infer<typeof CreatorDecideBody>): Promise<void> {
  const [cp] = await sql<{ status: string }[]>`select status from creator_profiles where user_id = ${body.userId}`;
  if (!cp) throw notFound('Application');
  const next =
    body.decision === 'approved' || body.decision === 'reinstated' ? 'active' :
    body.decision === 'rejected' ? 'rejected' : 'suspended';
  const from =
    body.decision === 'approved' ? ['pending'] :
    body.decision === 'rejected' ? ['pending'] :
    body.decision === 'suspended' ? ['active', 'pending'] : ['suspended'];
  if (!from.includes(cp.status)) throw new HttpError(409, 'bad_transition', `Cannot ${body.decision.replace(/ed$/, '')} a store that is ${cp.status}`);
  if ((body.decision === 'rejected' || body.decision === 'suspended') && !body.reason?.trim()) throw badRequest('Give the creator a reason');
  await sql`update creator_profiles set status = ${next} where user_id = ${body.userId}`;
  // suspending a store also takes its live listings down (buyers keep downloads)
  if (next === 'suspended') {
    await sql`update products set review_status = 'delisted', status = 'archived', rejection_reason = 'Store suspended'
      where creator_id = ${body.userId} and review_status = 'approved'`;
  }
  await recordHumanDecision('creator_application', body.userId, admin.id, next === 'active' ? 'approved' : 'rejected', body.reason ?? body.decision);
  await logAdminAction(admin, `market_creator_${body.decision}`, { userId: body.userId, reason: body.reason });
}

/** Re-run the AI screen on a pending application (e.g. after the model or prompt changed). */
export async function rescreenCreatorApplication(admin: SessionUser, userId: string): Promise<void> {
  await screenCreatorApplication(userId);
  await logAdminAction(admin, 'market_creator_rescreen', { userId });
}

export async function listReports(status: 'open' | 'investigating' | 'resolved' | 'dismissed' = 'open') {
  const rows = await sql<Record<string, never>[]>`
    select r.id, r.reason, r.description, r.status, r.resolution_notes, r.created_at,
      p.id as product_id, p.slug, p.name, p.status as product_status, p.review_status,
      rep.email as reporter_email, rep.display_name as reporter_name
    from product_reports r
    join products p on p.id = r.product_id
    left join profiles rep on rep.id = r.reporter_id
    where r.status = ${status}
    order by r.created_at asc
    limit 200`;
  return rows.map((r) => ({
    id: r['id'] as string,
    reason: r['reason'] as string,
    description: r['description'] as string,
    status: r['status'] as string,
    resolutionNotes: r['resolution_notes'] as string | null,
    createdAt: r['created_at'] as Date,
    product: { id: r['product_id'] as string, slug: r['slug'] as string, name: r['name'] as string, status: r['product_status'] as string, reviewStatus: r['review_status'] as string | null },
    reporter: (r['reporter_email'] as string | null) ?? (r['reporter_name'] as string | null) ?? 'Unknown',
  }));
}

export async function resolveReport(admin: SessionUser, body: z.infer<typeof ResolveReportBody>): Promise<void> {
  const rows = await sql`
    update product_reports set status = ${body.status}, resolution_notes = ${body.notes ?? null},
      resolved_by = ${admin.id}, resolved_at = case when ${body.status} = 'investigating' then null else now() end
    where id = ${body.reportId}
    returning id`;
  if (!rows.length) throw notFound('Report');
  await logAdminAction(admin, 'market_report_' + body.status, { reportId: body.reportId });
}

export async function listPayouts(status?: 'requested' | 'paid' | 'failed') {
  const rows = await sql<Record<string, never>[]>`
    select cp.id, cp.amount_cents, cp.status, cp.destination, cp.note, cp.requested_at, cp.processed_at,
      s.handle, s.store_name, s.user_id
    from creator_payouts cp
    join creator_profiles s on s.user_id = cp.creator_id
    ${status ? sql`where cp.status = ${status}` : sql``}
    order by cp.requested_at asc
    limit 200`;
  return rows.map((r) => ({
    id: r['id'] as string,
    amountCents: r['amount_cents'] as number,
    status: r['status'] as string,
    destination: r['destination'] as string | null,
    note: r['note'] as string | null,
    requestedAt: r['requested_at'] as Date,
    processedAt: r['processed_at'] as Date | null,
    creator: { id: r['user_id'] as string, handle: r['handle'] as string, storeName: r['store_name'] as string },
  }));
}

/** Mark a payout paid (sent manually in test mode) or failed (amount returns to the balance automatically). */
export async function updatePayout(admin: SessionUser, body: z.infer<typeof UpdatePayoutBody>): Promise<void> {
  const rows = await sql`
    update creator_payouts set status = ${body.status}, note = ${body.note ?? null},
      processed_at = now(), processed_by = ${admin.id}
    where id = ${body.payoutId} and status = 'requested'
    returning id`;
  if (!rows.length) throw new HttpError(409, 'already_processed', 'That payout was already processed');
  await logAdminAction(admin, 'market_payout_' + body.status, { payoutId: body.payoutId, note: body.note });
}

