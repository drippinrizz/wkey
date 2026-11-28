# WKeyClub — Everything outside the game.

The creator-commerce platform for streamers: a premium storefront for overlays, stream screens, thumbnails,
closing cards, widgets, media kits and brand kits, plus the browser tools to customize and export them, all
driven by one **Brand Vault**. Sister product: [ChatClipThat](https://chatclipthat.com) (video, clipping, captions).

```
apps/web            Next.js 16 storefront, studio, admin, hosted OBS sources
packages/templates  @wkey/templates — template schema, Brand Vault, resolution, fonts, catalog
packages/renderer   @wkey/renderer — one Canvas2D renderer for browser, OBS and server exports
supabase/migrations Postgres schema (RLS on every table)
scripts/            db setup/migrate/seed, preview rendering, export worker
docs/               ARCHITECTURE · CONTRACTS · SETUP · TEMPLATES · INTEGRATIONS
```

Quick start (no credentials needed):

```bash
npm install && cp .env.example .env.local && ln -sf ../../.env.local apps/web/.env.local
npm run db:setup && npm run db:migrate && npm run db:seed
npm run dev
```

Read `docs/SETUP.md` for production services (Supabase, Stripe test mode, Cloudflare R2, optional Anthropic) and
`docs/ARCHITECTURE.md` for how it fits together. The original W Key Club game lives on at `/play`.
