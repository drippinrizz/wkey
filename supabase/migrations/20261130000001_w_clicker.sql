create table if not exists public.w_clicker_totals (
  owner text primary key,
  presses bigint not null default 0 check (presses >= 0)
);
create table if not exists public.w_clicker_batches (
  id uuid primary key,
  owner text not null,
  presses smallint not null check (presses between 1 and 32)
);
alter table public.w_clicker_totals enable row level security;
alter table public.w_clicker_batches enable row level security;
