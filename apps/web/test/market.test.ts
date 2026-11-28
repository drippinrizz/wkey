import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { HttpError } from '@/server/http';
import { createCheckout } from '@/server/commerce/checkout';
import { fulfillOrder, refundOrder } from '@/server/commerce/fulfill';
import { becomeSeller, getSeller, getSellerByHandle, updateSeller } from '@/server/market/sellers';
import { createListing, updateListing, submitListing, validateListingFile, deleteListing } from '@/server/market/listings';
import { earningsSummary, requestPayout, HOLD_DAYS } from '@/server/market/earnings';
import { listMarketProducts } from '@/server/market/catalog';
import { upsertReview, canReview, reviewAggregates } from '@/server/market/reviews';
import { decideListing, listPayouts, updatePayout, listCreatorApplications, decideCreatorApplication } from '@/server/admin/market';
import { heuristicScreen, screenCreatorApplication, screenListing, latestReviews } from '@/server/market/ai-mod';
import type { SessionUser } from '@/server/auth';
import { makeUser, rand } from './commerce-fixtures';

afterAll(async () => {
  await sql.end();
});

const err = async (p: Promise<unknown>): Promise<HttpError | null> => {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof HttpError ? e : null;
  }
};

async function makeSeller(prefix = 'creator') {
  const user = await makeUser(prefix);
  const seller = await becomeSeller(user.id, { handle: `h${rand()}`, storeName: `Store ${prefix}`, bio: '', payoutEmail: `${prefix}-${rand()}@pay.test` });
  return { user, seller };
}

async function admin(): Promise<SessionUser> {
  const u = await makeUser('admin');
  await sql`update profiles set role = 'admin' where id = ${u.id}`;
  return { id: u.id, email: u.email, role: 'admin', displayName: null, avatarUrl: null };
}

/** Draft listing with enough content to pass submit validation. */
async function readyListing(creatorId: string, priceCents = 2000) {
  const { id, slug } = await createListing(creatorId, {
    name: `Emote pack ${rand()}`,
    tagline: 'Twelve angry frogs',
    description: 'Twelve hand-drawn frog emotes in PNG and GIF at 28, 56 and 112 pixels, ready for Twitch and Discord uploads.',
    kind: 'asset_pack',
    priceCents,
    licenseType: 'standard',
    included: ['12 emotes'],
  });
  await sql`insert into product_files (product_id, storage_key, filename, mime, bytes, status, uploaded_by)
    values (${id}, ${`products/${id}/${rand()}/frogs.zip`}, 'frogs.zip', 'application/zip', 1024, 'ready', ${creatorId})`;
  await sql`update products set media = ${sql.json([{ url: `/api/market/preview/${id}/x.png`, alt: 'preview', kind: 'image' }] as never)} where id = ${id}`;
  return { id, slug };
}

async function buyListing(buyer: { id: string; email: string }, slug: string) {
  const res = await createCheckout(
    { user: buyer, items: [slug] },
    {
      payments: {
        provider: 'stripe',
        async createSession(input) {
          return { url: 'https://test/checkout', sessionId: `cs_${rand()}` };
        },
      },
    },
  );
  await fulfillOrder(res.orderId!, { provider: 'stripe' });
  return res.orderId!;
}

describe('sellers', () => {
  it('opens a store once and rejects duplicate handles', async () => {
    const u = await makeUser('creator');
    const s = await becomeSeller(u.id, { handle: `h${rand()}`, storeName: 'Nova', bio: '' });
    expect(s.commissionBps).toBe(1000);
    // clean application → screened and activated immediately (heuristic baseline)
    expect(s.status).toBe('active');
    // idempotent for the same user
    const again = await becomeSeller(u.id, { handle: `other${rand()}`, storeName: 'X', bio: '' });
    expect(again.handle).toBe(s.handle);
    // another user cannot take the handle
    const u2 = await makeUser('creator');
    expect((await err(becomeSeller(u2.id, { handle: s.handle, storeName: 'Copy', bio: '' })))?.status).toBe(400);
    // reserved handles are refused
    expect((await err(becomeSeller(u2.id, { handle: 'admin', storeName: 'Nope', bio: '' })))?.status).toBe(400);
    // public lookup
    expect((await getSellerByHandle(s.handle))?.storeName).toBe('Nova');
  });

  it('updates the store without allowing status or commission changes through the patch', async () => {
    const { user, seller } = await makeSeller();
    const updated = await updateSeller(user.id, { storeName: 'Renamed' });
    expect(updated.storeName).toBe('Renamed');
    expect(updated.commissionBps).toBe(seller.commissionBps);
  });
});

describe('listings', () => {
  it('rejects bad prices and executable files', async () => {
    const { user } = await makeSeller();
    const bad = await err(createListing(user.id, { name: 'Cheap', tagline: '', description: '', kind: 'asset_pack', priceCents: 50, licenseType: 'standard', included: [] }));
    expect(bad?.status).toBe(400);
    expect(() => validateListingFile('setup.exe', 'application/zip')).toThrow();
    expect(() => validateListingFile('pack.zip', 'application/x-msdownload')).toThrow();
    expect(() => validateListingFile('pack.zip', 'image/png')).toThrow(); // extension/mime mismatch
    expect(() => validateListingFile('pack.zip', 'application/zip')).not.toThrow();
  });

  it('enforces submit preconditions, then locks the listing while in review', async () => {
    const { user } = await makeSeller();
    const { id } = await createListing(user.id, {
      name: `Bare ${rand()}`, tagline: '', description: 'too short', kind: 'asset_pack', priceCents: 1000, licenseType: 'standard', included: [],
    });
    expect((await err(submitListing(user.id, id)))?.message).toMatch(/file/i);
    await sql`insert into product_files (product_id, storage_key, filename, mime, bytes, status)
      values (${id}, ${`products/${id}/${rand()}/a.zip`}, 'a.zip', 'application/zip', 10, 'ready')`;
    expect((await err(submitListing(user.id, id)))?.message).toMatch(/preview/i);
    await sql`update products set media = ${sql.json([{ url: '/x.png', alt: '', kind: 'image' }] as never)} where id = ${id}`;
    expect((await err(submitListing(user.id, id)))?.message).toMatch(/40 characters/);
    await updateListing(user.id, id, { description: 'A long enough description of what is inside this pack and how to use it properly.' });
    await submitListing(user.id, id);
    // locked now
    expect((await err(updateListing(user.id, id, { name: 'New name' })))?.status).toBe(409);
    expect((await err(deleteListing(user.id, id)))?.status).toBe(409);
  });

  it('is invisible in the market until approved, visible after, archived on delist', async () => {
    const { user } = await makeSeller();
    const a = await admin();
    const { id, slug } = await readyListing(user.id);
    await submitListing(user.id, id);

    const before = await listMarketProducts({ limit: 200 });
    expect(before.some((m) => m.product.id === id)).toBe(false);

    // reject requires a reason; approval publishes
    expect((await err(decideListing(a, { productId: id, decision: 'rejected' })))?.status).toBe(400);
    await decideListing(a, { productId: id, decision: 'approved' });
    const after = await listMarketProducts({ limit: 200 });
    expect(after.some((m) => m.product.id === id)).toBe(true);

    await decideListing(a, { productId: id, decision: 'delisted', reason: 'test takedown' });
    const [row] = await sql`select status, review_status from products where id = ${id}`;
    expect(row).toMatchObject({ status: 'archived', review_status: 'delisted' });
    expect((await listMarketProducts({ limit: 200 })).some((m) => m.product.id === id)).toBe(false);
  });
});

describe('earnings', () => {
  it('writes one 90/10 sale row per item, idempotently, and none for self-purchases', async () => {
    const { user: creator } = await makeSeller();
    const a = await admin();
    const { id, slug } = await readyListing(creator.id, 2000);
    await submitListing(creator.id, id);
    await decideListing(a, { productId: id, decision: 'approved' });

    const buyer = await makeUser('buyer');
    const orderId = await buyListing(buyer, slug);
    // double fulfil is a no-op
    await fulfillOrder(orderId, { provider: 'stripe' });

    const rows = await sql`select kind, gross_cents, commission_cents, net_cents from creator_earnings where creator_id = ${creator.id} and order_id = ${orderId}`;
    expect(rows).toEqual([{ kind: 'sale', gross_cents: 2000, commission_cents: 200, net_cents: 1800 }]);

    const summary = await earningsSummary(creator.id);
    expect(summary.balanceCents).toBe(1800);
    expect(summary.availableCents).toBe(0); // inside the hold window
    expect(summary.pendingCents).toBe(1800);

    // creator buying their own listing earns nothing
    const selfOrder = await buyListing({ id: creator.id, email: 'self@test.dev' }, slug);
    const selfRows = await sql`select 1 from creator_earnings where order_id = ${selfOrder}`;
    expect(selfRows.length).toBe(0);
  });

  it('reverses earnings exactly once on refund', async () => {
    const { user: creator } = await makeSeller();
    const a = await admin();
    const { id, slug } = await readyListing(creator.id, 5000);
    await submitListing(creator.id, id);
    await decideListing(a, { productId: id, decision: 'approved' });
    const buyer = await makeUser('buyer');
    const orderId = await buyListing(buyer, slug);

    await refundOrder(orderId);
    await refundOrder(orderId); // idempotent
    const [sum] = await sql`select coalesce(sum(net_cents), 0)::int as s, count(*)::int as n from creator_earnings where order_id = ${orderId}`;
    expect(sum).toEqual({ s: 0, n: 2 });
    expect((await earningsSummary(creator.id)).balanceCents).toBe(0);
  });

  it('pays out only released earnings and releases the amount when a payout fails', async () => {
    const { user: creator } = await makeSeller();
    const a = await admin();
    const { id, slug } = await readyListing(creator.id, 10000);
    await submitListing(creator.id, id);
    await decideListing(a, { productId: id, decision: 'approved' });
    const buyer = await makeUser('buyer');
    await buyListing(buyer, slug);

    // held: nothing available yet
    expect((await err(requestPayout(creator.id, 9000)))?.status).toBe(409);
    // release the hold by backdating the sale
    await sql`update creator_earnings set created_at = now() - make_interval(days => ${HOLD_DAYS + 1}) where creator_id = ${creator.id}`;
    expect((await earningsSummary(creator.id)).availableCents).toBe(9000);

    // can't take more than available
    expect((await err(requestPayout(creator.id, 9001)))?.status).toBe(409);
    const payout = await requestPayout(creator.id, 6000);
    expect((await earningsSummary(creator.id)).availableCents).toBe(3000);

    // failed payout returns the amount
    await updatePayout(a, { payoutId: payout.id, status: 'failed', note: 'bad email' });
    expect((await earningsSummary(creator.id)).availableCents).toBe(9000);
    // processing a processed payout is refused
    expect((await err(updatePayout(a, { payoutId: payout.id, status: 'paid' })))?.status).toBe(409);

    const listed = await listPayouts('failed');
    expect(listed.some((p) => p.id === payout.id)).toBe(true);
  });
});

describe('ai moderation', () => {
  const fakeClient = (verdict: 'approve' | 'reject' | 'flag', summary = 'test verdict') =>
    ({
      beta: {
        messages: {
          parse: async () => ({
            usage: { input_tokens: 10, output_tokens: 5 },
            model: 'claude-test',
            stop_reason: 'end_turn',
            parsed_output: { verdict, riskScore: verdict === 'approve' ? 3 : 92, reasons: verdict === 'approve' ? [] : ['test reason'], summary },
          }),
        },
      },
    }) as never;

  it('heuristic: rejects prohibited terms, flags brand signals, clears clean text', () => {
    expect(heuristicScreen('premium aimbot overlay').verdict).toBe('rejected');
    expect(heuristicScreen('OFFICIAL Nintendo emotes').verdict).toBe('flagged');
    expect(heuristicScreen('Twelve frog emotes for your stream').verdict).toBe('approved');
  });

  it('auto-rejects a creator application with prohibited content', async () => {
    const u = await makeUser('creator');
    const s = await becomeSeller(u.id, { handle: `h${rand()}`, storeName: 'Best Viewbot Shop', bio: '' });
    expect(s.status).toBe('rejected');
    const review = (await latestReviews('creator_application', [u.id])).get(u.id);
    expect(review?.verdict).toBe('rejected');
    // editing the application re-screens it; a clean resubmission activates
    const fixed = await updateSeller(u.id, { storeName: 'Best Overlay Shop' });
    expect(fixed.status).toBe('active');
  });

  it('queues a suspicious application for a human, who can approve it', async () => {
    const u = await makeUser('creator');
    const s = await becomeSeller(u.id, { handle: `h${rand()}`, storeName: 'Official Nintendo Store', bio: '' });
    expect(s.status).toBe('pending');
    expect((await err(createListing(u.id, { name: 'Pack', tagline: '', description: '', kind: 'asset_pack', priceCents: 0, licenseType: 'standard', included: [] })))?.code).toBe('seller_pending');

    const a = await admin();
    const apps = await listCreatorApplications('pending');
    expect(apps.some((x) => x.userId === u.id && x.ai?.verdict === 'flagged')).toBe(true);
    await decideCreatorApplication(a, { userId: u.id, decision: 'approved' });
    expect((await getSeller(u.id))?.status).toBe('active');
  });

  it('auto-rejects a listing with prohibited content at submit', async () => {
    const { user } = await makeSeller();
    const { id } = await createListing(user.id, {
      name: `Aim trainer ${rand()}`, tagline: '', kind: 'asset_pack', priceCents: 1000, licenseType: 'standard', included: [],
      description: 'Includes a wallhack and cheat engine profile so you always win your placement games easily.',
    });
    await sql`insert into product_files (product_id, storage_key, filename, mime, bytes, status)
      values (${id}, ${`products/${id}/${rand()}/a.zip`}, 'a.zip', 'application/zip', 10, 'ready')`;
    await sql`update products set media = ${sql.json([{ url: '/x.png', alt: '', kind: 'image' }] as never)} where id = ${id}`;
    const result = await submitListing(user.id, id);
    expect(result.verdict).toBe('rejected');
    const [row] = await sql`select review_status, status, rejection_reason from products where id = ${id}`;
    expect(row).toMatchObject({ review_status: 'rejected', status: 'draft' });
    expect(row.rejection_reason).toBeTruthy();
  });

  it('LLM approval publishes a listing without a human; LLM rejection returns it with the reason', async () => {
    const { user } = await makeSeller();
    const a = await readyListing(user.id, 1500);
    await sql`update products set review_status = 'pending_review', submitted_at = now() where id = ${a.id}`;
    const approved = await screenListing(a.id, { client: fakeClient('approve') });
    expect(approved).toMatchObject({ verdict: 'approved', reviewer: 'ai' });
    const [live] = await sql`select status, review_status from products where id = ${a.id}`;
    expect(live).toMatchObject({ status: 'published', review_status: 'approved' });

    const b = await readyListing(user.id, 1500);
    await sql`update products set review_status = 'pending_review', submitted_at = now() where id = ${b.id}`;
    const rejected = await screenListing(b.id, { client: fakeClient('reject', 'Stolen artwork.') });
    expect(rejected.verdict).toBe('rejected');
    const [back] = await sql`select status, review_status, rejection_reason from products where id = ${b.id}`;
    expect(back).toMatchObject({ status: 'draft', review_status: 'rejected', rejection_reason: 'Stolen artwork.' });
  });

  it('LLM rejection of an application closes the store', async () => {
    const u = await makeUser('creator');
    await sql`insert into creator_profiles (user_id, handle, store_name, bio, status) values (${u.id}, ${`h${rand()}`}, 'Looks Fine', 'but is not', 'pending')`;
    const r = await screenCreatorApplication(u.id, { client: fakeClient('reject', 'Impersonation.') });
    expect(r).toMatchObject({ verdict: 'rejected', reviewer: 'ai' });
    expect((await getSeller(u.id))?.status).toBe('rejected');
  });

  it('suspending a store delists its live listings', async () => {
    const { user } = await makeSeller();
    const a = await admin();
    const { id } = await readyListing(user.id, 1500);
    await sql`update products set review_status = 'pending_review' where id = ${id}`;
    await screenListing(id, { client: fakeClient('approve') });
    await decideCreatorApplication(a, { userId: user.id, decision: 'suspended', reason: 'test suspension' });
    const [row] = await sql`select status, review_status from products where id = ${id}`;
    expect(row).toMatchObject({ status: 'archived', review_status: 'delisted' });
    expect((await err(createListing(user.id, { name: 'Nope', tagline: '', description: '', kind: 'asset_pack', priceCents: 0, licenseType: 'standard', included: [] })))?.code).toBe('seller_suspended');
    // reinstate restores selling (listings stay delisted until re-submitted)
    await decideCreatorApplication(a, { userId: user.id, decision: 'reinstated' });
    expect((await getSeller(user.id))?.status).toBe('active');
  });
});

describe('reviews', () => {
  it('lets buyers review once, blocks everyone else and the creator', async () => {
    const { user: creator } = await makeSeller();
    const a = await admin();
    const { id, slug } = await readyListing(creator.id, 1500);
    await submitListing(creator.id, id);
    await decideListing(a, { productId: id, decision: 'approved' });

    const stranger = await makeUser('stranger');
    expect(await canReview(stranger.id, id)).toBe(false);
    expect((await err(upsertReview(stranger.id, id, { rating: 5, body: 'fake' })))?.status).toBe(400);

    const buyer = await makeUser('buyer');
    await buyListing(buyer, slug);
    expect(await canReview(buyer.id, id)).toBe(true);
    await upsertReview(buyer.id, id, { rating: 4, body: 'Solid pack' });
    await upsertReview(buyer.id, id, { rating: 5, body: 'Even better after the update' }); // upsert, not duplicate
    const agg = (await reviewAggregates([id])).get(id);
    expect(agg).toEqual({ average: 5, count: 1 });

    expect((await err(upsertReview(creator.id, id, { rating: 5, body: 'mine' })))?.status).toBe(403);
  });
});
