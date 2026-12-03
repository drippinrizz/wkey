# WKeyClub — Setup & launch checklist

Buddy voices use the server-side `INWORLD_API_KEY` Base64 credential from Inworld. Apply the buddy voice migration and set the key in the production web environment before deploying. Each OBS browser source plays the selected character’s voice. Enable “Control audio via OBS” in the browser source properties to give it its own mixer fader.

Everything runs locally with **zero credentials** (dev adapters for auth, payments and storage).
Production needs the services below. Each step says exactly what to paste where.

## 1. Local development

```bash
npm install
cp .env.example .env.local          # defaults work for local Postgres
ln -sf ../../.env.local apps/web/.env.local
npm run db:setup                    # creates the database + a local auth stub
npm run db:migrate                  # applies supabase/migrations
npm run db:seed                     # categories, templates, products, demo promo codes
npm run dev                         # http://localhost:3000
```

- Sign in at `/login` with any email (dev mode — no email is sent). Put your email in `ADMIN_EMAILS` to get `/admin`.
- Checkout uses the **dev payment simulator** (`/checkout/dev`) which calls the same fulfilment code as the Stripe webhook.
- Uploads and exports are stored under `.data/storage/` and served through signed local URLs.
- `npm test` runs the unit/integration suite against your local database; `npm run typecheck` type-checks everything.
- `npm run previews` re-renders template previews into `apps/web/public/previews/` after catalog changes.
- `npm run worker` drains queued export jobs (normally exports render inline; the worker is for heavy/batch load).

All dev adapters are **refused when `NODE_ENV=production`**.

## 2. Production services (human configuration required)

| # | Service | What to do | Env vars |
|---|---|---|---|
| 1 | **Supabase** (new project, e.g. `wkeyclub`) | Run migrations: `supabase link` + `supabase db push`, or `DATABASE_URL=<direct conn> npm run db:migrate`. Do **not** run `db:setup` against Supabase (it only creates the local auth stub; it skips automatically when `auth` exists). Auth → Providers: enable **Google** (OAuth client from Google Cloud Console; authorized redirect `https://<project>.supabase.co/auth/v1/callback`) and **Email** (magic link). Auth → URL configuration: Site URL `https://wkeyclub.com`, redirect allow-list `https://wkeyclub.com/auth/callback`. | `DATABASE_URL` (Transaction pooler, port 6543), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| 2 | **Stripe** (test mode first) | Configure `https://wkeyclub.com/api/webhooks/stripe` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed`. Copy the signing secret. Buddy checkout creates its monthly prices from the plan catalog. Forward local events with `stripe listen --forward-to localhost:3000/api/webhooks/stripe`. Apply the buddy plans migration and deploy the metered broadcast worker with the web app before opening subscription checkout. | `STRIPE_SECRET_KEY=sk_test_…`, `STRIPE_WEBHOOK_SECRET=whsec_…` |
| 3 | **Go live with payments** | Only after explicit launch authorization: swap to live keys and set `STRIPE_ALLOW_LIVE=true` (the app refuses to boot with a live key otherwise). | `STRIPE_ALLOW_LIVE` |
| 4 | **Cloudflare R2** | Create bucket `wkeyclub-assets` (private). R2 → Manage API tokens → Object Read & Write scoped to the bucket. CORS on the bucket: allow `PUT, GET` from `https://wkeyclub.com` with header `content-type` (browser direct uploads). | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` |
| 5 | **App secret** | `openssl rand -base64 48` | `APP_SECRET` |
| 6 | **Admin** | Your email(s), comma-separated. | `ADMIN_EMAILS` |
| 7 | **Anthropic** (optional — AI thumbnail concepts) | console.anthropic.com → API key. Capped per user per day; usage + cost visible in `/admin`. Model is configurable. | `ANTHROPIC_API_KEY`, `AI_DAILY_LIMIT_PER_USER`, `AI_MODEL` (optional) |
| 8 | **remove.bg** (optional — server-side background removal) | Without it, the studio falls back to in-browser person segmentation. | `REMOVE_BG_API_KEY` |
| 9 | **ChatClipThat** (later) | See `docs/INTEGRATIONS.md`. | `CHATCLIPTHAT_API_BASE`, `CHATCLIPTHAT_SHARED_SECRET` |

## 3. Hosting

The platform is a Next.js 16 app (`apps/web`) and needs a Node host. **Vercel** is the lowest-ops option:

- Import the repo, **Root Directory** `apps/web`, framework Next.js, install command `npm install` (run at repo root by Vercel's monorepo detection), Node 22.
- Add every env var above for Production (and Preview with test keys).
- Set `NEXT_PUBLIC_SITE_URL=https://wkeyclub.com` and point the domain at Vercel.
- Server exports use `@napi-rs/canvas` (prebuilt binaries for linux-x64 — no system packages) and read fonts from `public/fonts` (included in the function bundle via `outputFileTracingIncludes`).

**The legacy W Key game** is still deployed by `.github/workflows/deploy.yml` (FTP to Namecheap) from `apps/web/public/play/`.
When you move `wkeyclub.com` DNS to the new host, the game keeps working at `/play` inside the new app — then disable the FTP workflow.

## 4. Operating checklist (solo founder)

- **Daily**: `/admin` overview — revenue, funnel leak, render failures, AI spend.
- **New template**: `/admin/templates/new` → paste JSON (see `docs/TEMPLATES.md`) → validate → preview → publish → attach to a product in `/admin/products`.
- **Promo**: `/admin/promos` → create code → share.
- **Support**: `/admin/customers` → look up by email → re-run fulfilment / grant product.
- **Refunds**: refund in Stripe → the `charge.refunded` webhook revokes access automatically.
