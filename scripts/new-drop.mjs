/**
 * new-drop.mjs — the monthly limited-time "drop" harness.
 *
 * A drop is a time-boxed release of templates/assets (one per month). This script is the repeatable
 * tool the owner runs each month. It is idempotent: running it again for the same month updates the
 * existing drop instead of creating a duplicate.
 *
 * Run it from the repo root (so `drops/` and `.env.local` resolve). Requires DATABASE_URL (the pooler
 * connection string, same one `npm run db:migrate` / `db:seed` use) and the drops schema applied
 * (supabase/migrations/20261128000004_drops.sql).
 *
 *   node scripts/new-drop.mjs [YYYY-MM] [options]        # scaffold: upsert the drop row + write a manifest
 *   node scripts/new-drop.mjs [YYYY-MM] --apply [flags]  # link the manifest's products into the drop
 *   node scripts/new-drop.mjs [YYYY-MM] --audience        # list subscribers to announce the drop to
 *   node scripts/new-drop.mjs --help
 *
 * YYYY-MM defaults to NEXT month (you scaffold ahead of time). Examples:
 *   node scripts/new-drop.mjs 2026-12 --theme "Winter neon"
 *   node scripts/new-drop.mjs 2026-12 --apply --publish
 *   node scripts/new-drop.mjs 2026-12 --audience --out drops/december-2026-emails.txt
 *
 * Flags:
 *   --month YYYY-MM     month of the drop (or pass it positionally)
 *   --slug  <slug>      override the auto slug (default: "<monthname>-<year>", e.g. december-2026)
 *   --name  <name>      override the display name (default: "<Month> <Year> Drop")
 *   --theme <theme>     theme label stored on the drop (default: "")
 *   --force             scaffold: overwrite an existing manifest file (default: keep owner edits)
 *   --apply             read the manifest and upsert drop_products membership rows
 *   --publish           apply: also set the listed products' status to 'published'
 *   --prune             apply: remove memberships for products no longer in the manifest
 *   --audience          list the subscribers (and opted-in members) for the announcement
 *   --out <file>        audience: also write the newline-delimited email list to <file>
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import postgres from 'postgres';
import { loadEnv } from './env.mjs';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

// ---------------------------------------------------------------- args

function parseArgs(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--apply') opts.apply = true;
    else if (a === '--audience') opts.audience = true;
    else if (a === '--publish') opts.publish = true;
    else if (a === '--prune') opts.prune = true;
    else if (a === '--force') opts.force = true;
    else if (a === '--month') opts.month = argv[++i];
    else if (a === '--slug') opts.slug = argv[++i];
    else if (a === '--name') opts.name = argv[++i];
    else if (a === '--theme') opts.theme = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a.startsWith('--')) fail(`unknown option: ${a}`);
    else opts._.push(a);
  }
  return opts;
}

function fail(msg) {
  console.error(`new-drop: ${msg}`);
  process.exit(1);
}

/** Resolve the drop's month, slug, name, theme and UTC window from the options. */
function resolveDrop(opts) {
  const monthArg = opts.month || opts._[0];
  let year, monthIndex;
  if (monthArg) {
    const m = /^(\d{4})-(\d{2})$/.exec(monthArg.trim());
    if (!m) fail(`month must be YYYY-MM (got "${monthArg}")`);
    year = Number(m[1]);
    monthIndex = Number(m[2]) - 1;
    if (monthIndex < 0 || monthIndex > 11) fail(`month out of range: ${monthArg}`);
  } else {
    // default: next month
    const now = new Date();
    year = now.getUTCFullYear();
    monthIndex = now.getUTCMonth() + 1;
    if (monthIndex > 11) { monthIndex = 0; year += 1; }
  }
  const startsAt = new Date(Date.UTC(year, monthIndex, 1));
  const endsAt = new Date(Date.UTC(year, monthIndex + 1, 1)); // exclusive: first instant of next month
  const slug = (opts.slug || `${MONTHS[monthIndex]}-${year}`).toLowerCase();
  if (!/^[a-z0-9-]+$/.test(slug)) fail(`slug must match ^[a-z0-9-]+$ (got "${slug}")`);
  const label = `${MONTHS[monthIndex][0].toUpperCase()}${MONTHS[monthIndex].slice(1)} ${year}`;
  const name = opts.name || `${label} Drop`;
  const theme = opts.theme || '';
  return { year, monthIndex, slug, name, theme, startsAt, endsAt };
}

/** scheduled | active | ended, computed from the window relative to now. */
function statusFor(startsAt, endsAt, now = new Date()) {
  if (now < startsAt) return 'scheduled';
  if (now < endsAt) return 'active';
  return 'ended';
}

// ---------------------------------------------------------------- manifest

function manifestPath(slug) {
  return path.resolve('drops', `${slug}.json`);
}

function scaffoldManifest(drop) {
  return {
    _help: `Monthly drop manifest. Fill "products" with storefront product slugs (see packages/templates/src/catalog). availableFrom/availableUntil are ISO strings or null (null = use the drop window). Then run: node scripts/new-drop.mjs --slug ${drop.slug} --apply`,
    slug: drop.slug,
    name: drop.name,
    theme: drop.theme,
    startsAt: drop.startsAt.toISOString(),
    endsAt: drop.endsAt.toISOString(),
    products: [
      { product: 'REPLACE-with-product-slug', availableFrom: null, availableUntil: null, sort: 0 },
    ],
  };
}

function readManifest(slug) {
  const p = manifestPath(slug);
  if (!fs.existsSync(p)) fail(`no manifest at ${path.relative(process.cwd(), p)} — run the scaffold first (node scripts/new-drop.mjs <YYYY-MM>)`);
  let json;
  try {
    json = JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (err) {
    fail(`manifest ${p} is not valid JSON: ${err.message}`);
  }
  if (!Array.isArray(json.products)) fail(`manifest ${p} has no "products" array`);
  return json;
}

// ---------------------------------------------------------------- db

function connect() {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) fail('DATABASE_URL is not set (see .env.example). Use the pooler connection string.');
  return postgres(url, { max: 1, prepare: false, onnotice: () => {} });
}

async function assertDropsSchema(sql) {
  const [{ ok }] = await sql`select to_regclass('public.drops') is not null as ok`;
  if (!ok) fail('the drops schema is not applied — run `npm run db:migrate` (supabase/migrations/20261128000004_drops.sql)');
}

/** Idempotent upsert of the drop row. Returns the stored row. */
async function upsertDrop(sql, drop) {
  const status = statusFor(drop.startsAt, drop.endsAt);
  const [row] = await sql`
    insert into public.drops (slug, name, theme, starts_at, ends_at, status)
    values (${drop.slug}, ${drop.name}, ${drop.theme}, ${drop.startsAt}, ${drop.endsAt}, ${status})
    on conflict (slug) do update set
      name = excluded.name, theme = excluded.theme,
      starts_at = excluded.starts_at, ends_at = excluded.ends_at, status = excluded.status
    returning id, slug, name, theme, starts_at, ends_at, status`;
  return row;
}

// ---------------------------------------------------------------- commands

async function cmdScaffold(sql, drop, opts) {
  const row = await upsertDrop(sql, drop);
  console.log(`drop upserted: ${row.slug} (${row.status})  ${row.starts_at.toISOString()} → ${row.ends_at.toISOString()}`);

  const p = manifestPath(drop.slug);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  if (fs.existsSync(p) && !opts.force) {
    console.log(`manifest kept (already exists): ${path.relative(process.cwd(), p)}  (use --force to overwrite)`);
  } else {
    fs.writeFileSync(p, JSON.stringify(scaffoldManifest(drop), null, 2) + '\n');
    console.log(`manifest written: ${path.relative(process.cwd(), p)}`);
  }
  console.log('\nnext: author templates in packages/templates, add their product slugs to the manifest, then run with --apply.');
}

async function cmdApply(sql, drop, opts) {
  const manifest = readManifest(drop.slug);
  // keep the row in sync with the manifest window/name/theme, then relink
  const row = await upsertDrop(sql, {
    ...drop,
    name: manifest.name || drop.name,
    theme: manifest.theme ?? drop.theme,
    startsAt: manifest.startsAt ? new Date(manifest.startsAt) : drop.startsAt,
    endsAt: manifest.endsAt ? new Date(manifest.endsAt) : drop.endsAt,
  });

  const entries = manifest.products.filter((e) => e && e.product && e.product !== 'REPLACE-with-product-slug');
  if (!entries.length) fail('manifest has no real product slugs yet (still just the placeholder)');
  const slugs = [...new Set(entries.map((e) => e.product))];

  const found = await sql`select id, slug, status from public.products where slug = any(${slugs})`;
  const bySlug = new Map(found.map((r) => [r.slug, r]));
  const missing = slugs.filter((s) => !bySlug.has(s));
  if (missing.length) fail(`these product slugs are not in the catalog: ${missing.join(', ')}`);

  let linked = 0;
  for (const e of entries) {
    const prod = bySlug.get(e.product);
    await sql`
      insert into public.drop_products (drop_id, product_id, available_from, available_until, sort)
      values (${row.id}, ${prod.id}, ${e.availableFrom ?? null}, ${e.availableUntil ?? null}, ${e.sort ?? 0})
      on conflict (drop_id, product_id) do update set
        available_from = excluded.available_from,
        available_until = excluded.available_until,
        sort = excluded.sort`;
    linked++;
  }

  let pruned = 0;
  if (opts.prune) {
    const keepIds = entries.map((e) => bySlug.get(e.product).id);
    const removed = await sql`delete from public.drop_products where drop_id = ${row.id} and not (product_id = any(${keepIds}::uuid[])) returning product_id`;
    pruned = removed.length;
  }

  let published = 0;
  if (opts.publish) {
    const ids = [...new Set(entries.map((e) => bySlug.get(e.product).id))];
    const updated = await sql`
      update public.products set status = 'published', published_at = coalesce(published_at, now())
      where id = any(${ids}::uuid[]) and status <> 'published' returning id`;
    published = updated.length;
  }

  console.log(`applied drop ${row.slug} (${row.status}):`);
  console.log(`  linked products   ${linked}`);
  if (opts.prune) console.log(`  pruned stale      ${pruned}`);
  if (opts.publish) console.log(`  newly published   ${published}`);
  if (!opts.publish) console.log('  (products not auto-published — pass --publish, or publish from the admin dashboard)');
}

async function cmdAudience(sql, drop, opts) {
  const [row] = await sql`select slug, name, status, starts_at, ends_at from public.drops where slug = ${drop.slug}`;
  if (!row) fail(`no drop "${drop.slug}" — scaffold it first`);
  console.log(`announcing: ${row.name} (${row.slug}, ${row.status})  ${row.starts_at.toISOString()} → ${row.ends_at.toISOString()}`);

  // The audience = everyone who signed up through the welcome crate (public.subscribers, owned by
  // migration 20261128000003_subscribers.sql) plus members who opted into marketing. De-duplicated.
  // Sending the actual email is out of scope — this only produces the recipient list.
  let rows;
  try {
    rows = await sql`
      select email, 'subscriber' as via, min(created_at) as since from public.subscribers group by email
      union
      select email, 'member' as via, min(created_at) as since from public.profiles
        where marketing_opt_in and email is not null group by email
      order by email`;
  } catch (err) {
    if (err && err.code === '42P01') {
      fail('public.subscribers does not exist yet — apply supabase/migrations/20261128000003_subscribers.sql (the loot-box subscribers table) first');
    }
    throw err;
  }
  // De-dupe emails that appear in both sources (keep one line per email).
  const seen = new Set();
  const audience = [];
  for (const r of rows) {
    if (seen.has(r.email)) continue;
    seen.add(r.email);
    audience.push(r.email);
  }

  console.log(`\naudience: ${audience.length} recipient(s)`);
  for (const email of audience) console.log(`  ${email}`);

  if (opts.out) {
    const p = path.resolve(opts.out);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, audience.join('\n') + (audience.length ? '\n' : ''));
    console.log(`\nwrote ${audience.length} email(s) to ${path.relative(process.cwd(), p)}`);
  }
  console.log('\n(email delivery is out of scope — hand this list to your email provider / a send job.)');
}

// ---------------------------------------------------------------- main

function printHelp() {
  console.log(`new-drop.mjs — monthly limited-time drop harness (run from the repo root)

  node scripts/new-drop.mjs [YYYY-MM] [options]        scaffold: upsert the drop row + write drops/<slug>.json
  node scripts/new-drop.mjs [YYYY-MM] --apply [flags]  link the manifest's products into the drop
  node scripts/new-drop.mjs [YYYY-MM] --audience        list subscribers to announce the drop to

  YYYY-MM defaults to next month. Options:
    --month YYYY-MM   month of the drop (or pass positionally)
    --slug  <slug>    override slug (default "<monthname>-<year>", e.g. december-2026)
    --name  <name>    override display name (default "<Month> <Year> Drop")
    --theme <theme>   theme label stored on the drop
    --force           scaffold: overwrite an existing manifest
    --apply           read the manifest and upsert drop_products rows
      --publish       apply: also set the listed products' status to 'published'
      --prune         apply: remove memberships no longer in the manifest
    --audience        list the announcement recipients (subscribers + opted-in members)
      --out <file>    audience: also write the newline-delimited email list to <file>

  Requires DATABASE_URL (pooler) and the drops schema (supabase/migrations/20261128000004_drops.sql).`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) return printHelp();

  const drop = resolveDrop(opts);
  const sql = connect();
  try {
    await assertDropsSchema(sql);
    if (opts.audience) await cmdAudience(sql, drop, opts);
    else if (opts.apply) await cmdApply(sql, drop, opts);
    else await cmdScaffold(sql, drop, opts);
  } catch (err) {
    console.error('new-drop failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

main();
