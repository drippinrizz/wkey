create table public.buddy_memories (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.browser_sources(id) on delete cascade,
  event_key text not null,
  kind text not null check (kind in ('result','highlight','detail','joke','exchange','community')),
  story text not null check (length(story) between 1 and 640),
  from_broadcast boolean not null,
  happened_at timestamptz not null,
  search_text tsvector generated always as (to_tsvector('english', story)) stored,
  embedding real[] check (cardinality(embedding) = 384),
  unique (source_id, event_key)
);
alter table public.buddy_memories enable row level security;
create index buddy_memories_recent on public.buddy_memories(source_id, happened_at desc);
create index buddy_memories_terms on public.buddy_memories using gin(search_text);
create index buddy_memories_unindexed on public.buddy_memories(happened_at) where embedding is null;
alter table public.buddy_capture add column selected_game text;
