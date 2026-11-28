-- Newsletter / "drops" subscribers.
-- Collected by the first-visit welcome crate in exchange for the WELCOME15 code, and reused to
-- announce the monthly limited-time drops. A separate migration owns the drops schema itself;
-- this table only captures interested emails.
--
-- PII: RLS is enabled with NO policies, so the public anon/authenticated keys cannot read or write
-- it. All access is through the Next.js server (the privileged DATABASE_URL role), matching the
-- access model in the core schema.

create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  source text not null default 'welcome_crate',
  created_at timestamptz not null default now()
);

alter table public.subscribers enable row level security;
revoke all on public.subscribers from anon, authenticated;
