# Cross-workstream contracts

These are fixed before parallel implementation. Change them only via the lead.

## Routes (pages)

| Route | Owner | Notes |
|---|---|---|
| `/` | C | Homepage |
| `/shop`, `/shop/[category]` | C | Catalog + category landing (SEO). Filters via query: `style`, `kind`, `price=free`, `sort` |
| `/products/[slug]` | C | Product detail; "Customize" → `/studio/new?template=<id>`; "Add to cart"; free → "Claim free" (`POST /api/claim`) |
| `/cart` | C | Uses `POST /api/checkout/quote` and `POST /api/checkout` |
| `/checkout/success?order=<id>` | B | Polls `GET /api/orders/<id>` until `fulfilled` |
| `/library` | B | Purchases, downloads (product files), unlocked templates, exports |
| `/account` | B | Profile, purchase history (orders), sign out |
| `/licensing` | C | License terms (standard / extended) |
| `/guides`, `/guides/[slug]` | C | OBS install guides (`obs-browser-source`, `obs-overlay`, `obs-stream-screens`, `obs-widgets`, `streamlabs`, `twitch-panels`) |
| `/tools`, `/tools/thumbnail-maker`, `/tools/stream-screens`, `/tools/closing-cards`, `/tools/overlay-builder`, `/tools/widgets`, `/tools/media-kit`, `/tools/social-graphics` | C | Indexable landing pages for each generator; CTA into studio |
| `/studio/new?template=<id>` or `?tool=<ToolKey>` | D | Creates a project (or anonymous local draft) and opens the editor |
| `/studio/[projectId]` | D | Editor (thumbnail / stream-screens / closing-cards / overlay / social modes chosen from template kind) |
| `/studio/local` | D | Anonymous draft editor (localStorage), prompts sign-in to save/export |
| `/projects` | D | Saved projects |
| `/brand` | D | Brand Vault |
| `/studio/widgets`, `/studio/widgets/[id]` | E | Widget builder |
| `/studio/media-kit`, `/studio/media-kit/[id]` | E | Media kit + rate card builder |
| `/kit/[slug]` | E | Public hosted media kit |
| `/s/[token]` | E | Hosted OBS browser source (transparent, no chrome) |
| `/admin/**` | F | Admin dashboard |
| `/login` | lead | done |
| `/market` | market | Creator marketplace browse; `?creator=<handle>` is a storefront view (docs/MARKET.md) |
| `/sell`, `/sell/new`, `/sell/[id]` | market | Creator store dashboard + listing editor |
| `/admin/market` | market | Listing review queue, reports, payouts |

Studio and `/s/*` and `/admin` do **not** use the `(site)` layout (full-screen). Use route folders outside `(site)`.

## API

All JSON. Mutations are same-origin only (`withApi`). Errors: `{ error: { code, message, details? } }`.

### Commerce (B)
- `POST /api/checkout/quote` `{ items: string[] /*product slugs*/, promoCode?: string }` →
  `{ lines: [{ productId, slug, name, unitPriceCents, discountCents, totalCents, owned: boolean }], subtotalCents, discountCents, totalCents, currency, promo: { code, applied: boolean, message } | null }` (public)
- `POST /api/checkout` same body → `{ kind: 'redirect', url }` (Stripe/dev checkout) | `{ kind: 'fulfilled', orderId }` (total 0). 401 if signed out.
- `GET /api/orders/[id]` → `{ id, status, totalCents, items: [{ name, slug, totalCents }], createdAt }` (owner only)
- `POST /api/claim` `{ slug }` → `{ ok: true }` claims a free product (auth)
- `POST /api/webhooks/stripe` (cross-origin)
- `GET /api/library/download?file=<product_file_id>` → 302 to signed URL (entitlement checked)
- Dev checkout (paymentsMode=dev only): `/checkout/dev?order=<id>` page simulating payment → calls the same `fulfillOrder()`

### Studio (D)
- `GET/PUT /api/brand` — Brand Vault (BrandProfileSchema)
- `GET /api/templates/[id]` → `{ template, tier, entitled: boolean, unlockProducts: [{slug,name,priceCents}] }`
- `POST /api/projects` `{ templateId, name?, document? }` → `{ id }` ; `GET/PATCH/DELETE /api/projects/[id]` (PATCH `{ name?, document? }`, ≤256 KB)
- `POST /api/uploads` `{ filename, contentType, bytes }` → `{ assetId, uploadUrl }` ; `POST /api/uploads/[id]/complete` → `{ assetId, url /* asset://id */, width, height }`
- `GET /api/assets/[id]/url` → `{ url }` signed (owner only) — used to display `asset://` images in the browser
- `POST /api/exports` `{ projectId, artboardId?, format: 'png'|'jpg'|'webp', scale?: 1|2|3|4 }` → `{ jobId, status, downloadUrl? }` ; `GET /api/exports/[id]` → `{ status, downloadUrl?, error? }`
- `POST /api/exports/authorize` `{ projectId }` → `{ ok: true, token }` (entitlement gate for client-side WebM recording)
- `POST /api/ai/thumbnail-concepts` `{ topic, game?, tone? }` → `{ concepts: [{ title, hook, layoutHint, palette }] }` (metered)
- `POST /api/cutout` multipart image → PNG with background removed (only if REMOVE_BG_API_KEY; else 501 and the client uses in-browser segmentation)

### Streaming & business (E)
- `GET/POST /api/sources` ; `GET/PATCH/DELETE /api/sources/[id]` (owner) — `POST { kind: 'widget'|'overlay'|'screen', widgetType?, projectId?, name, config }` → `{ id, token, url }`
- `POST /api/sources/[id]/rotate` → new token
- `GET /api/s/[token]` (public, cross-origin) → `{ kind, config, template?, document?, brand, updatedAt }` with ETag
- `POST /api/s/[token]/data` (owner, same-origin) — live updates e.g. `{ goalCurrent: 42 }`
- `GET/POST /api/media-kits`, `GET/PATCH/DELETE /api/media-kits/[id]`, `GET /api/media-kits/[id]/pdf`

### Admin (F)
- `/api/admin/**` — every handler calls `requireAdmin()` first.

## Shared server modules (lead-owned; import, don't fork)
`@/server/db` (`sql`), `@/server/auth` (`getUser`, `requireUser`, `requireAdmin`, `requireUserPage`, `requireAdminPage`),
`@/server/http` (`withApi`, `parseJson`, `json`, `HttpError` helpers, `clientIp`), `@/server/rate-limit`, `@/server/analytics` (`track`),
`@/server/storage` (`storage()`), `@/server/crypto`, `@/server/catalog`, `@/server/templates`, `@/server/entitlements`, `@/server/brand`,
`@/lib/env` (`serverEnv`), `@/lib/site`, `@/lib/cart`, `@/lib/track`, `@/components/ui/*`.

If you need a change in a lead-owned file, make the **smallest additive change** and list it in your final report.

## Cross-links between workstreams
- Product card / detail "Customize" → `/studio/new?template=<id>`
- Studio "Unlock" (locked template) → `/products/<slug>` of the cheapest product from `GET /api/templates/[id]`
- Studio overlay/screen project "Get OBS URL" → `POST /api/sources { kind: 'overlay', projectId }`
- Library "Open in studio" → `/studio/new?template=<id>`
- Admin template preview uses `@wkey/renderer` in the browser
