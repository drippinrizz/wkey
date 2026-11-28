-- Moderation: a moderator role, creator applications (screened before selling), and an AI+human
-- moderation log. The AI mod screens every creator application and every submitted listing
-- (src/server/market/ai-mod.ts); moderators and admins work the queues in /admin/market.
--
-- Decision policy (enforced in code):
--   * Listings: LLM verdicts carry authority (approve → published, reject → rejected, flag → human).
--     Heuristic fallback (no API key) only auto-rejects clear violations; everything else waits for a human.
--   * Creator applications: clean → active (store shell only — listings are still individually gated),
--     violations → rejected, suspicious → pending for a human.

-- ---------------------------------------------------------------- moderator role

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer', 'moderator', 'admin'));

create or replace function public.is_moderator() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('moderator', 'admin'));
$$;

-- ---------------------------------------------------------------- creator applications

alter table public.creator_profiles drop constraint if exists creator_profiles_status_check;
alter table public.creator_profiles add constraint creator_profiles_status_check
  check (status in ('pending', 'active', 'suspended', 'rejected'));
alter table public.creator_profiles alter column status set default 'pending';

-- browser-key inserts now create applications, not active stores
drop policy if exists creator_profiles_own_insert on public.creator_profiles;
create policy creator_profiles_own_insert on public.creator_profiles for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and commission_bps = 1000);

-- ---------------------------------------------------------------- moderation log (AI + human decisions)

create table public.moderation_reviews (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('creator_application', 'listing')),
  -- creator_profiles.user_id or products.id
  subject_id uuid not null,
  reviewer text not null check (reviewer in ('ai', 'heuristic', 'human')),
  verdict text not null check (verdict in ('approved', 'rejected', 'flagged', 'error')),
  risk_score int check (risk_score between 0 and 100),
  reasons jsonb not null default '[]'::jsonb,
  summary text not null default '',
  model text,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index moderation_reviews_subject_idx on public.moderation_reviews (subject_type, subject_id, created_at desc);

-- server-only (privileged connection); RLS on with no policies for the public keys
alter table public.moderation_reviews enable row level security;

-- ---------------------------------------------------------------- moderators can work the safety queues via public keys

drop policy if exists product_reports_read on public.product_reports;
create policy product_reports_read on public.product_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_moderator());
drop policy if exists product_reports_admin on public.product_reports;
create policy product_reports_admin on public.product_reports for update to authenticated
  using (public.is_moderator()) with check (public.is_moderator());
drop policy if exists product_reviews_own_delete on public.product_reviews;
create policy product_reviews_own_delete on public.product_reviews for delete to authenticated
  using (user_id = auth.uid() or public.is_moderator());
