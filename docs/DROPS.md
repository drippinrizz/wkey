# Monthly drops

A **drop** is a limited-time release of templates and assets, one per month. Products join a drop for a
set window and the storefront can show "available until &lt;date&gt;". When the month ends the drop is
over. Subscribers who joined through the welcome crate get an announcement.

This doc is the runbook for shipping one each month. It touches three pieces of the repo:

- `supabase/migrations/20261128000004_drops.sql` — the `drops` and `drop_products` tables.
- `scripts/new-drop.mjs` — the harness CLI (scaffold, apply, announce). Idempotent; safe to re-run.
- `drops/<slug>.json` — one manifest per drop, listing the products that are in it. You edit this by hand.

## Data model

```
drops                         one row per month
  id            uuid pk
  slug          text unique   e.g. "december-2026"
  name          text          e.g. "December 2026 Drop"
  theme         text          free label, e.g. "Winter neon"
  starts_at     timestamptz   first instant of the month (UTC)
  ends_at       timestamptz   first instant of the next month (exclusive)
  status        text          scheduled | active | ended  (computed from the window)
  created_at / updated_at

drop_products                 which products are in a drop, and when they are buyable
  drop_id        uuid  -> drops(id)    on delete cascade
  product_id     uuid  -> products(id) on delete cascade
  available_from  timestamptz  null = fall back to the drop's starts_at
  available_until timestamptz  null = fall back to the drop's ends_at
  sort           int
  pk (drop_id, product_id)
```

`drop_products` is a join table rather than columns on `products`, so a product can appear in more than
one drop over time (a re-release) and each membership carries its own window.

### Visibility (RLS)

RLS mirrors `products`: it is defense in depth on top of the server, which does all writes through the
privileged `DATABASE_URL` role.

- `scheduled` drops are hidden from the anon/authenticated keys until they go `active`. So you can build
  next month's drop in the database ahead of time without leaking it.
- `active` and `ended` drops (and their `drop_products` rows) are readable by anon/authenticated.
- Writes are admin-only from a browser client; the Next.js server bypasses RLS with its own connection.

### Status lifecycle

`status` is derived from the window versus "now": before `starts_at` it is `scheduled`, during the window
`active`, after `ends_at` `ended`. The script sets it every time it runs. It does **not** flip on its own
in the database, so to activate a drop the day the month starts, run the scaffold again for that month
(it is idempotent) — e.g. from a scheduled task on the 1st:

```
node scripts/new-drop.mjs $(date -u +%Y-%m)
```

## The monthly flow

Prerequisites: `DATABASE_URL` set (the pooler connection string, same one `npm run db:migrate` uses) and
the drops migration applied (`npm run db:migrate`). Run every command from the repo root.

### 1. Author the templates

Design this month's templates and assets in `packages/templates` following the existing conventions in
[docs/TEMPLATES.md](TEMPLATES.md): add/extend a style under `src/catalog/styles/`, and let the product
seeds in `src/catalog/products.ts` (or `products-business.ts`) derive the storefront products. Run
`npm run db:seed` so the products exist in the database. Note each product **slug** — that is what the
manifest references.

### 2. Scaffold the drop

```
node scripts/new-drop.mjs 2026-12 --theme "Winter neon"
```

Month defaults to **next** month if you omit it. This:

- upserts the `drops` row (slug `december-2026`, the full-month UTC window, status computed from the date);
- writes a manifest at `drops/december-2026.json` if one does not exist yet (`--force` overwrites).

Override the slug/name with `--slug` / `--name` if you want something other than the month default.

### 3. Fill in the manifest

Edit `drops/<slug>.json` and replace the placeholder with the product slugs in this drop:

```json
{
  "slug": "december-2026",
  "name": "December 2026 Drop",
  "theme": "Winter neon",
  "startsAt": "2026-12-01T00:00:00.000Z",
  "endsAt": "2027-01-01T00:00:00.000Z",
  "products": [
    { "product": "cyberpunk-overlay-pack", "availableFrom": null, "availableUntil": null, "sort": 0 },
    { "product": "cyberpunk-stream-screens", "availableFrom": null, "availableUntil": null, "sort": 1 }
  ]
}
```

`availableFrom` / `availableUntil` are ISO strings, or `null` to use the drop's own window. `sort` orders
the products on the drop page. The `startsAt` / `endsAt` in the manifest are authoritative on apply, so
you can hand-tune the window here.

### 4. Apply (link the products into the drop)

```
node scripts/new-drop.mjs 2026-12 --apply
```

Resolves each product slug to its id and upserts the `drop_products` rows (idempotent). It fails loudly
if a slug is not in the catalog. Useful flags:

- `--publish` — also set the listed products' `status` to `published` (otherwise publish them from the
  admin dashboard or the seed, as usual).
- `--prune` — remove memberships for products you took out of the manifest.

### 5. Publish

Make sure the drop's products are `published` (via `--publish` above, the admin dashboard, or the seed).
Scheduled drops stay private until their `starts_at`; on the 1st, re-run the scaffold (step 2, same
month) so the status becomes `active`.

### 6. Announce

```
node scripts/new-drop.mjs 2026-12 --audience --out drops/december-2026-emails.txt
```

Prints — and optionally writes — the de-duplicated list of recipients: everyone in `public.subscribers`
(the welcome-crate email capture) plus members with `marketing_opt_in`. **Sending the email is out of
scope** here; hand the list to your email provider or a send job. If `public.subscribers` does not exist
yet, apply its migration (`20261128000003_subscribers.sql`) first.

## Quick reference

| Command | What it does |
| --- | --- |
| `node scripts/new-drop.mjs [YYYY-MM]` | Scaffold the drop row + manifest (month defaults to next month) |
| `node scripts/new-drop.mjs [YYYY-MM] --apply` | Link the manifest's products into the drop |
| `node scripts/new-drop.mjs [YYYY-MM] --apply --publish --prune` | Link, publish, and drop stale memberships |
| `node scripts/new-drop.mjs [YYYY-MM] --audience` | List the announcement recipients |
| `node scripts/new-drop.mjs --help` | Full flag list |

Everything is idempotent: re-running a step updates in place, never duplicates.
