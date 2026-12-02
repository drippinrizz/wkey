-- Existing buddies and purchasers retain their prepaid experience. No recurring charges are created.
create table public.buddy_legacy_access (
  user_id uuid primary key references auth.users(id) on delete cascade
);
insert into public.buddy_legacy_access(user_id)
select user_id from public.browser_sources where kind='avatar'
union select user_id from public.credit_purchases where status='paid';

create table public.buddy_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('chat-react','cohost','cohost-intelligence')),
  provider text not null check (provider in ('dev','stripe')),
  status text not null default 'checkout',
  checkout_id text unique,
  stripe_subscription text unique,
  customer_id text,
  cancel_at_end boolean not null default false,
  created_at timestamptz not null default now(),
  period_start timestamptz,
  period_end timestamptz
);
create unique index buddy_open_subscription on public.buddy_subscriptions(user_id)
  where status not in ('canceled','incomplete_expired','expired');
create table public.buddy_plan_usage (
  subscription_id uuid not null references public.buddy_subscriptions(id) on delete cascade,
  period_start timestamptz not null,
  watched_ms bigint not null default 0 check (watched_ms>=0),
  enhanced_replies integer not null default 0 check (enhanced_replies>=0),
  primary key(subscription_id, period_start)
);
-- A worker process reports cumulative decoded time. Polls, stops and retries may arrive out of order.
create table public.buddy_watch_grants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null, epoch uuid not null,
  subscription_id uuid not null references public.buddy_subscriptions(id) on delete cascade,
  period_start timestamptz not null, period_end timestamptz not null,
  plan text not null, unique(session_id,epoch,subscription_id,period_start)
);
alter table public.buddy_watch_grants enable row level security;
create table public.buddy_watch_readers (
  id uuid primary key,
  subscription_id uuid not null references public.buddy_subscriptions(id) on delete cascade,
  elapsed_ms bigint not null,
  sampled_at timestamptz not null
);
alter table public.buddy_legacy_access enable row level security;
alter table public.buddy_subscriptions enable row level security;
alter table public.buddy_plan_usage enable row level security;
alter table public.buddy_watch_readers enable row level security;
