# WKeyClub — a lil buddy for your stream.

One product: the **AI buddy**. A rigged character that sits on your stream as a single OBS browser source,
reads your Twitch chat (anonymous IRC, no login), hears your mic, reacts with free reflexes (poses, particles,
waving, falling asleep) and talks with AI quips paid in credits. Plus merch. Everything else was removed in the
2026-11-28 pivot (it lives on in git history). Sister product: [ChatClipThat](https://chatclipthat.com).

```
apps/web            Next.js 16 app: landing + demo, /buddy builder, /s/<token> OBS page, credits, merch, admin
  src/lib/buddy     schema, reflex engine, Twitch IRC client (all client-safe, unit-tested)
  src/components/buddy  WebGL rig, mind hook, stage, builder, landing demo
  src/server/buddy.ts   ownership, public payload, the credit-guarded AI brain
supabase/migrations Postgres schema (RLS on every table)
scripts/            db setup/migrate
docs/               ARCHITECTURE · CONTRACTS · SETUP · INTEGRATIONS (pre-pivot docs describe the old product)
```

The gelatinous slime, paper bag and wire paperclip ship as editable Blender rigs and animated GLBs. The proof gallery includes their full rear turns and a ten-minute single-source OBS recording with real Twitch chat. [Gallery and OBS evidence](docs/studio-proof/README.md) · [Overlay and CAM contract](docs/BUDDY-PERFORMANCE.md) · [Blender sources](art/buddies)

Quick start (no credentials needed):

```bash
npm install && cp .env.example .env.local && ln -sf ../../.env.local apps/web/.env.local
npm run db:setup && npm run db:migrate
npm run dev
```

Read `docs/SETUP.md` for production services (Supabase, Stripe test mode, Cloudflare R2, optional Anthropic) and
`docs/ARCHITECTURE.md` for how it fits together. The original W Key Club game lives on at `/play`.
