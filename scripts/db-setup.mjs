// Local development database bootstrap.
// Creates the database from DATABASE_URL (if missing) and a minimal Supabase-compatible `auth`
// schema stub so migrations apply unchanged. Never run against a real Supabase project:
// Supabase already provides the auth schema (the script detects it and skips the stub).
import postgres from 'postgres';
import { loadEnv } from './env.mjs';

loadEnv();
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set (see .env.example)');
const u = new URL(url);
const dbName = u.pathname.slice(1);
const admin = new URL(url);
admin.pathname = '/postgres';

const root = postgres(admin.toString(), { max: 1, onnotice: () => {} });
const exists = await root`select 1 from pg_database where datname = ${dbName}`;
if (!exists.length) {
  await root.unsafe(`create database "${dbName}"`);
  console.log(`created database ${dbName}`);
}
await root.end();

const sql = postgres(url, { max: 1, onnotice: () => {} });
const [{ has_auth }] = await sql`select exists(select 1 from information_schema.schemata where schema_name = 'auth') as has_auth`;
if (!has_auth) {
  await sql.unsafe(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
    end $$;
    create schema auth;
    create table auth.users (
      id uuid primary key default gen_random_uuid(),
      email text unique,
      raw_user_meta_data jsonb not null default '{}'::jsonb,
      created_at timestamptz not null default now()
    );
    create or replace function auth.uid() returns uuid language sql stable as $f$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $f$;
  `);
  console.log('created local auth schema stub (dev only)');
}
await sql.end();
console.log('db setup ok');
