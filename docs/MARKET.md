# Creator marketplace

Creators sell their own digital assets (overlays, emote packs, sound packs, presets, documents) through the
existing commerce rails. A creator listing **is a `products` row** with `creator_id` set, so cart, checkout,
webhook fulfilment, entitlements, the library and downloads all work unchanged.

## Lifecycle

```
draft ──submit──▶ pending_review ──approve──▶ approved (status=published, live in /market and /shop product pages)
                        │                         │
                        └──reject (reason)──▶ rejected (back to editable)   approved ──delist──▶ delisted (status=archived;
                                                                            prior buyers keep entitlements + downloads)
```

`products_creator_review` and `products_creator_published` check constraints make illegal states unrepresentable:
first-party products never carry a review_status, and a creator product can only be `published` while `approved`.

## Money

- Checkout/fulfilment unchanged. `fulfillInTx` additionally calls `recordSaleEarningsInTx`: one `creator_earnings`
  row per creator order item — gross = item total, commission = `creator_profiles.commission_bps` (default 10%),
  net = gross − commission. Idempotent via a unique `(order_item_id, kind)` index; self-purchases earn nothing.
- `refundOrder` writes exact reversal rows (same idempotency).
- Balance = Σ net. **Available** = Σ net of sales older than the 7-day hold (+ all refunds) − payouts in
  `requested`/`paid`. A payout marked `failed` therefore releases its amount with no extra ledger row.
- Payouts are manual in test mode: creator requests (min $10, advisory-locked against races), admin sends via
  PayPal test and marks paid/failed in /admin/market.

## Files

- Deliverables: `product_files` with the presign-PUT-confirm flow (`status pending → ready`), stored under
  `products/<productId>/<fileId>/<name>`. Allowlist (no executables anywhere), 20 files / 200 MB each / 1 GB per
  listing. Buyers download through the existing entitlement-checked `/api/library/download`.
- Previews: validated images from `user_assets` are **copied** to `products/<productId>/previews/<uuid>.<ext>` and
  served via `/api/market/preview/<productId>/<name>` (302 to a signed URL; visible only while the listing is).

## Moderation: the AI mod + the moderator role

- **Roles**: `profiles.role` is `customer | moderator | admin`. Moderators reach only `/admin/market`
  (queue, creator applications, reports — not payouts or the rest of admin); `requireModerator()` guards the
  routes and the admin sidebar collapses to the safety queue for them. Admins set roles on
  `/admin/customers/[id]`.
- **AI mod** (`src/server/market/ai-mod.ts`, logged in `moderation_reviews` with reviewer `ai | heuristic | human`):
  - Every **creator application** (opening a store) is screened on submit: clean → active instantly,
    clear violations (impersonation, prohibited goods) → rejected with a creator-facing reason,
    uncertain → pending in the Creators tab. A rejected applicant can edit and resubmit (re-screened).
  - Every **listing** is screened on submit: LLM approve → published with no human touch, LLM reject →
    returned to the creator with the reason, flag → human queue. Without an API key (or over the daily
    AI budget) the heuristic baseline only auto-rejects unambiguous violations — it never auto-publishes.
  - Uses `ANTHROPIC_API_KEY` + `AI_MODEL` via the same client/pricing as studio AI; every call is metered
    in `ai_usage` (feature `moderation`) under the platform-wide daily budget.
- **Suspension**: suspending a store (Creators tab) archives its live listings; buyers keep their downloads.

## Reviews, reports, trust

- `product_reviews`: verified buyers only (active entitlement), one per user per product (upsert), never on your
  own listing. Rendered on every creator product page; aggregates on market cards.
- `product_reports`: 5/day/user, triaged in /admin/market (open → investigating → resolved/dismissed).
- RLS on every new table mirrors the core access model (server authorizes in code; policies are defense in depth).

## Surfaces

| Route | What |
|---|---|
| `/market` | Public browse: creator listings only, search/kind/free/sort filters, `?creator=<handle>` storefront view |
| `/products/[slug]` | Existing detail page + creator byline, rating, "Files you get", reviews, report |
| `/sell` | Creator dashboard: open store, listings with status, earnings, payout requests |
| `/sell/new`, `/sell/[id]` | Listing editor: details, file uploads, preview images, submit |
| `/admin/market` | Review queue (approve/reject/delist), reports, payouts; badge in the admin sidebar |

APIs: `/api/sell/**` (profile, listings, files, previews, earnings, payouts), `/api/products/[slug]/reviews|report`,
`/api/market/preview/**`, `/api/admin/market/**`. All follow `withApi` + `requireUser`/`requireAdmin` conventions.

## Dev

- Tests: `apps/web/test/market.test.ts` (sellers, listing gates, visibility, earnings math + idempotency,
  refunds, payout holds, reviews). Note `admin-auth.test.ts` requires dev-auth env (`NEXT_PUBLIC_SUPABASE_URL`
  unset) to pass — pre-existing behavior.
- Demo content: `npx tsx scripts/seed-market-demo.ts` (idempotent; `--purge` removes it). Demo users
  (`*@market-demo.wkeyclub.local`) cannot sign in; demo file rows are metadata-only until R2 is configured.
  The demo listings are currently `archived` in the prod DB so the pre-marketplace deploy doesn't show them
  in /shop — re-run the seed after deploying to publish them in /market.
- Signed-in local testing: `node scripts/dev-sandbox.mjs` → http://localhost:3001 with dev email auth
  (admin: dev-admin@wkeyclub.local), dev checkout, local storage, and the isolated `_test` database.

## v2 candidates

Stripe Connect direct payouts, public creator storefront pages with custom slugs, bundles of creator assets,
discount codes on listings, asset versioning/updates, seller analytics, automated malware scanning on upload.
