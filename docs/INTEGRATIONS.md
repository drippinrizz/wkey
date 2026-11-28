# Integrations

## ChatClipThat ↔ WKeyClub

The two products are complementary and independently deployable. WKeyClub must work as a standalone storefront;
ChatClipThat must never need WKeyClub's database. They share **contracts**, not infrastructure.

### Shared contracts (already in this repo)

| Contract | Location | Used by ChatClipThat for |
|---|---|---|
| `BrandProfile` (Brand Vault) | `packages/templates/src/brand.ts` | Branded captions, closing cards, watermarks in the video editor |
| `Template` + `ProjectDocument` | `packages/templates/src/schema.ts`, `project.ts` | Rendering WKeyClub closing cards / overlays inside the editor |
| Renderer | `packages/renderer` | Same pixels in both products (browser canvas or server Skia); `time` parameter drives animated frames for video compositing |

Both packages are framework-free TypeScript and can be published as private npm packages (`@wkey/templates`, `@wkey/renderer`) or vendored.

### Planned API surface (server-to-server, HMAC-signed with `CHATCLIPTHAT_SHARED_SECRET`)

| Endpoint (WKeyClub) | Purpose |
|---|---|
| `GET /api/integrations/cct/brand?user=<external_id>` | Brand Vault for a linked account |
| `GET /api/integrations/cct/assets?user=…&kind=closing-card` | The user's closing-card projects + entitlement flags |
| `POST /api/integrations/cct/render` | Render a project frame/sequence (static PNG now; frames for video later) |
| `POST /api/integrations/cct/thumbnail` | Create a thumbnail project from a clip still + title (auto thumbnail generation) |
| Webhook → ChatClipThat `entitlement.updated` | Keep premium overlay/caption access in sync |

### Identity

- Cross-product sign-in: both products can share one Supabase project for Auth **or** link accounts via OAuth-style
  account linking; `profiles.external_ids` stores `{ "chatclipthat": "<id>" }`. Linking (not shared DB) is the default
  recommendation to avoid coupling.

### Commerce

- Bundles that include ChatClipThat benefits are modelled as WKeyClub products with `kind='bundle'`; fulfilment emits
  `entitlement.updated` to ChatClipThat. `orders.attribution` records cross-promo sources (`utm_source=chatclipthat`).
- Memberships (`memberships` table, `products.membership_included`) are architected but not sold yet.

### Cross-promotion
- WKeyClub footer/home link to ChatClipThat; closing-card studio says "drop into ChatClipThat or any editor".
- Attribution params are preserved through checkout.

## Platform data (Twitch / YouTube / Kick)

Dynamic widget data (live follower counts, subs, goals) and media-kit statistics are **manual today**. Authenticated
integrations (Twitch EventSub, YouTube Data/Analytics API) plug in through:
- `apps/web/src/lib/media-kit/sources.ts` (analytics import adapter interface)
- `POST /api/s/[token]/data` (live widget data — the same path an EventSub handler would write to)

No statistics are ever synthesized or estimated; imported figures will carry their source and timestamp.
