# WKeyClub — Architecture

> **Everything outside the game.** WKeyClub is the creator-commerce platform: a premium storefront
> plus browser-based creative tools for streamers. ChatClipThat (sister product) handles video;
> WKeyClub handles brand, visual assets, streaming utilities and digital commerce.

## 1. Audit of the previous repository (2026-11-28)

| What existed | Decision |
|---|---|
| Static "W Key Club" clicker game (`index.html`, `script.js` 97 KB, `styles.css`, `themes.js`), Xano backend at `api.wkeyclub.com`, Google OAuth through Xano | **Preserved unchanged** at `apps/web/public/play/` (served at `/play`). It is the brand's origin story and still the live site. |
| `New folder/` — an older copy of the same game | Removed (identical duplicate; recoverable from git history). |
| GitHub Action: FTP deploy of repo root to Namecheap on push to `main` with `dangerous-clean-slate` | Re-pointed to `apps/web/public/play/` so merging this branch keeps the live game exactly as it is. The new platform deploys to a Node host (Vercel recommended) — see `docs/SETUP.md`. |
| No package manager, no commerce, no database of our own | New monorepo. Nothing reusable beyond the brand, domain and W-key mark (which inspired the keycap logo). |

## 2. Stack

| Concern | Choice | Why |
|---|---|---|
| App | **Next.js 16 (App Router) + React 19 + TypeScript**, Tailwind v4 | SSR/SEO for every landing page, route handlers for APIs, one deployable |
| Data | **Postgres (Supabase)** via `postgres.js` on the server | Plain SQL, works with Supabase pooler; local dev = any Postgres |
| Auth | **Supabase Auth** (Google + magic link) via `@supabase/ssr`; dev email sign-in fallback (refused in production) | |
| Payments | **Stripe Checkout** (test mode), inline `price_data` (no Stripe catalog sync), idempotent webhook | DB is the single price source; admins edit prices in one place |
| Storage | **Cloudflare R2** (S3 API) with short-lived signed URLs; local-disk adapter in dev | Zero-egress delivery of downloads/exports |
| Rendering | **`@wkey/renderer`** — one Canvas2D renderer used by the browser editor, hosted OBS sources and server exports (`@napi-rs/canvas`, prebuilt Skia) | WYSIWYG: preview == export |
| Templates | **`@wkey/templates`** — Zod-validated declarative JSON schema + Brand Vault resolution | Admins publish JSON without code changes |
| AI | Claude (Anthropic API) for thumbnail *concepts* only (text), metered + capped per user | Value where it matters, cheap everywhere else |
| Analytics | First-party `analytics_events` table | No third-party trackers; funnel queries in admin |

Every external integration has a **dev adapter** so the whole product runs locally with zero credentials:
`authMode` (supabase|dev), `paymentsMode` (stripe|dev), `storageMode` (r2|local). Dev adapters are refused when `NODE_ENV=production`.

## 3. Repository layout

```
apps/web/                     Next.js app
  public/play/                legacy W Key game (unchanged)
  public/fonts/               20 OFL font families (TTF) shared by browser + server rendering
  public/previews/            generated template previews  (scripts/render-previews.ts)
  src/app/(site)/             storefront + account pages (header/footer layout)
  src/app/studio/             full-screen creative tools
  src/app/admin/              admin dashboard
  src/app/s/[token]/          hosted OBS browser sources (transparent, chrome-less)
  src/app/api/                route handlers
  src/server/                 server-only modules (db, auth, storage, catalog, commerce, exports…)
  src/components/             ui/ (primitives), site/, store/, studio/, admin/
  src/lib/                    client-safe utilities
packages/templates/           @wkey/templates: schema, brand, project, resolve, fonts, styles, catalog
packages/renderer/            @wkey/renderer: Canvas2D renderer (+ ./node for server)
supabase/migrations/          SQL migrations (applied by scripts/db-migrate.mjs or `supabase db push`)
scripts/                      db setup/migrate, seed, preview rendering, export worker
docs/                         this file, SETUP.md (credentials), TEMPLATES.md (authoring), INTEGRATIONS.md
```

## 4. Core contracts

### 4.1 Template (packages/templates/src/schema.ts)
```
Template { schemaVersion:1, id, version, kind, style, name, fields[], artboards[], license, exportFormats, maxExportScale }
Field    { key, type(text|color|image|font|number|toggle|select|datetime|list), default, bind?: BrandBinding, optionPresets? }
Artboard { id, width, height, aspect, background, transparent, layers[], durationMs, guides[] }
Layer    = text | image | shape | vector | pattern | widget   (+ locked, editable[], animation, shadow, blend)
```
Dynamic values: `{ "ref": "fieldKey" }` anywhere; text supports `{{fieldKey}}`.

### 4.2 Project (packages/templates/src/project.ts)
Only deltas: `{ templateId, templateVersion, artboardId, brandSync, fields{}, artboards{ [id]: { overrides, added, removed, order } } }`.
Overrides are filtered by each layer's `editable` grants — locked design layers cannot be altered even by a crafted request.

### 4.3 Resolution precedence (resolve.ts)
`user field value` → `select optionPresets` → `Brand Vault (if brandSync)` → `field default`.
`resolveArtboard(template, project, brand)` → `ResolvedArtboard` (no refs) → `renderArtboard(ctx, resolved, opts)`.

### 4.4 Image sources
`asset://<user_asset_id>` (user upload; server checks ownership), `/template-assets/...` and `/previews/...` (static).
**The server renderer never fetches arbitrary URLs** (SSRF). Browser-side, `asset://` is mapped to a signed URL.

### 4.5 Entitlements (src/server/entitlements.ts)
Free-tier templates: always usable. Premium: requires an entitlement to a product that unlocks the template
(directly or through a bundle) or (future) an active membership on a `membership_included` product.
Previews of locked templates are fully customizable but watermarked; clean exports are rendered **server-side** only after the check.

### 4.6 Hosted browser sources
`/s/<token>` renders a project or widget config with `@wkey/renderer` on a transparent page using `requestAnimationFrame`.
Tokens are 144-bit random, revocable (rotate) and disable-able. Config changes are picked up by polling `/api/sources/<token>` (ETag).

## 5. Database (supabase/migrations/20261128000001_core.sql)

`profiles` · `user_assets` · `brand_profiles` · `categories` · `templates` · `template_versions` · `products` ·
`product_templates` · `product_files` · `bundle_items` · `promo_codes` · `orders` · `order_items` · `entitlements` ·
`memberships` · `payment_events` · `projects` · `export_jobs` · `browser_sources` · `media_kits` ·
`analytics_events` · `ai_usage` · `rate_limits`

RLS is enabled on every table (own-rows policies; published-only catalog reads; server-only tables have no policies).
The app server uses a privileged connection and authorizes in code — RLS is defense in depth.

## 6. Commerce flow

1. Cart (client, slugs only) → `POST /api/checkout` → server re-prices from DB, validates promo, creates `orders(pending)` + `order_items`.
2. Total = 0 → fulfil immediately (`provider=free`). Else Stripe Checkout Session (test mode) with `metadata.order_id`.
3. `POST /api/webhooks/stripe` → verify signature → insert `payment_events(id)` (**idempotency key**; duplicates are no-ops) →
   `fulfillOrder(orderId)` in one transaction: mark paid, grant `entitlements` (bundles expand), increment promo redemptions.
4. Success page polls order status; library shows downloads (signed URLs, 10-minute TTL) and unlocked templates.

## 7. Export pipeline

`POST /api/exports` → auth → rate limit + daily quota → resolve project → **entitlement check** → `export_jobs(queued)` →
render with `@wkey/renderer/node` (inline for small jobs; `scripts/render-worker.ts` drains the queue for heavy ones) →
store in R2 `users/<uid>/exports/<job>.<ext>` → `user_assets(kind=export)` → signed download URL.
Pixel caps per template (`maxExportScale`) and globally (`DEFAULT_MAX_PIXELS`) bound cost. Failures are recorded with
`error`, `render_ms` for the admin cost/failure dashboard. Animated (WebM) exports are recorded client-side with
`MediaRecorder` from the same renderer, gated by the same entitlement check.

## 8. Workstreams & ownership (parallel build)

| Workstream | Owns |
|---|---|
| Foundation (lead) | packages/templates (schema/resolve/brand/fonts), packages/renderer core, migrations, `src/server/{db,auth,http,crypto,storage,rate-limit,analytics,catalog,templates,entitlements,brand}.ts`, `components/ui/*`, `components/site/*`, layouts, docs/ARCHITECTURE.md |
| A. Creative engine | `packages/templates/src/catalog/**`, renderer refinements, `scripts/render-previews.ts`, `public/previews/**`, `public/template-assets/**`, docs/TEMPLATES.md |
| B. Commerce backend | `src/server/commerce/**`, `/api/checkout`, `/api/webhooks/stripe`, `/api/orders/**`, `/api/library/**`, `/api/claim`, `scripts/seed.ts`, library/account/purchase pages, `test/commerce*` |
| C. Storefront & SEO | home, `/shop/**`, `/products/**`, `/cart`, `/checkout/**` pages, `/tools` + tool landing pages, `/guides/**`, `/licensing`, sitemap/robots/OG/JSON-LD, `components/store/**` |
| D. Creator studio | `/studio/**`, `/brand`, `/projects`, `src/server/{projects,exports,uploads,ai}*.ts`, `/api/{projects,exports,uploads,brand,ai}/**`, `components/studio/**`, `scripts/render-worker.ts` |
| E. Streaming & business tools | `/s/[token]`, `/studio/widgets/**`, `/api/sources/**`, `src/server/sources.ts`, media kit builder (`/studio/media-kit`, `/kit/[slug]`, PDF), `components/widgets/**`, `components/media-kit/**` |
| F. Admin | `/admin/**`, `/api/admin/**`, `src/server/admin/**`, `components/admin/**` |
| QA & security | tests across slices, security review, final integration |

## 9. Implementation sequence

- **Phase 1 Foundation** — audit ✔, design system ✔, schema/migrations ✔, auth ✔, storage ✔, catalog, checkout + fulfilment, library, Brand Vault.
- **Phase 2 Creative engine** — template schema ✔, renderer ✔, editor, thumbnail / stream screen / closing card generators, static exports.
- **Phase 3 Streaming** — overlay builder, hosted browser sources, widgets, WebM exports.
- **Phase 4 Business** — media kit builder, rate cards, PDF, shareable profiles.
- **Phase 5 Ecosystem** — ChatClipThat integration (contracts in docs/INTEGRATIONS.md), cross-promos, membership.
