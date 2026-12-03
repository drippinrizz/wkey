-- One replaceable playback slot per buddy. Only a recently issued line can be synthesized.
create table public.buddy_voice_playback (
  source_id uuid primary key references public.browser_sources(id) on delete cascade,
  line_id uuid not null,
  words text check (length(words) between 1 and 240),
  issued_at timestamptz not null default now(),
  claimed boolean not null default false,
  mp3 bytea
);
alter table public.buddy_voice_playback enable row level security;
create index buddy_voice_expiry on public.buddy_voice_playback(issued_at);
