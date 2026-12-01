-- One expiring producer per avatar. No media or transcript is stored here.
create table public.buddy_capture (
  source_id uuid primary key references public.browser_sources(id) on delete cascade,
  session_id uuid unique not null,
  token_hash text not null,
  expires_at timestamptz not null,
  game_epoch uuid,
  last_moment_ms bigint not null default 0,
  interpreting_until timestamptz,
  interpretation_id uuid
);
alter table public.buddy_capture enable row level security;
