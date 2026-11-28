// Applies supabase/migrations/*.sql in order, once each (tracked in public.schema_migrations).
// For hosted Supabase you can instead run `supabase db push`; both use the same files.
import postgres from 'postgres';
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from './env.mjs';

loadEnv();
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const sql = postgres(url, { max: 1, onnotice: () => {} });
await sql`create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
// server-only bookkeeping: RLS on with no policies so the Supabase anon/authenticated keys can't read or change it
await sql`alter table public.schema_migrations enable row level security`;
const dir = path.resolve('supabase/migrations');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const applied = new Set((await sql`select name from public.schema_migrations`).map((r) => r.name));
for (const file of files) {
  if (applied.has(file)) continue;
  const body = fs.readFileSync(path.join(dir, file), 'utf8');
  await sql.begin(async (tx) => {
    await tx.unsafe(body);
    await tx`insert into public.schema_migrations (name) values (${file})`;
  });
  console.log(`applied ${file}`);
}
await sql.end();
console.log('migrations up to date');
