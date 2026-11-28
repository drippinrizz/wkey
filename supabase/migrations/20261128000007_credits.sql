-- AI credits: one prepaid balance per account, spent by every AI feature (thumbnail generator,
-- title concepts, the AI chat-questions OBS source). Bought in packs through Stripe Checkout.
-- Server-only tables (RLS on, no policies): the app reads and writes them with the service connection.

create table public.credit_balances (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

-- Every change to a balance, with the balance after it. `ref` makes grants idempotent
-- (one purchase grants once, one failed AI call refunds once).
create table public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null check (delta <> 0),
  balance_after integer not null check (balance_after >= 0),
  reason text not null check (reason in ('purchase', 'spend', 'refund', 'reversal', 'grant')),
  feature text,
  ref text,
  created_at timestamptz not null default now()
);
create index credit_ledger_user_idx on public.credit_ledger (user_id, created_at desc);
create unique index credit_ledger_ref_idx on public.credit_ledger (reason, ref) where ref is not null;

create table public.credit_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pack text not null,
  credits integer not null check (credits > 0),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'usd',
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'failed', 'refunded')),
  provider text not null default 'stripe' check (provider in ('stripe', 'dev')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index credit_purchases_user_idx on public.credit_purchases (user_id, created_at desc);
create index credit_purchases_pi_idx on public.credit_purchases (stripe_payment_intent_id);

alter table public.credit_balances enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.credit_purchases enable row level security;
