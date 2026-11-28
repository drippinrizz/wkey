-- Creator marketplace: creators sell their own assets through the existing products/orders/entitlements rails.
--
-- Model:
--   * A creator product is a normal `products` row with creator_id set, gated by review_status.
--     Approval sets status='published' (same public visibility path as first-party products);
--     delisting archives it while prior buyers keep their entitlements and downloads.
--   * Money: checkout/fulfilment are unchanged. Fulfilment additionally writes `creator_earnings`
--     rows (sale, idempotent per order item); refunds write reversal rows. Balance = sum(net_cents).
--     Commission is taken at sale time (commission_bps snapshot from creator_profiles, default 10%).
--   * Access model matches 20261128000001_core.sql: the Next.js server authorizes in code through the
--     privileged connection; RLS here is defense in depth.

-- ---------------------------------------------------------------- creator profiles

create table public.creator_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9-]{3,30}$'),
  store_name text not null,
  bio text not null default '',
  status text not null default 'active' check (status in ('active', 'suspended')),
  commission_bps int not null default 1000 check (commission_bps between 0 and 10000),
  payout_email citext,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger creator_profiles_updated before update on public.creator_profiles for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- products: creator ownership + review gate

alter table public.products
  add column creator_id uuid references auth.users(id) on delete restrict,
  add column review_status text check (review_status in ('draft', 'pending_review', 'approved', 'rejected', 'delisted')),
  add column rejection_reason text,
  add column submitted_at timestamptz,
  -- creator products always carry a review_status; first-party products never do
  add constraint products_creator_review check ((creator_id is null) = (review_status is null)),
  -- a creator product can only be publicly published while approved
  add constraint products_creator_published check (creator_id is null or status <> 'published' or review_status = 'approved');

create index products_creator_idx on public.products (creator_id, created_at desc) where creator_id is not null;
create index products_review_queue_idx on public.products (review_status, submitted_at) where review_status = 'pending_review';

-- product_files: staged uploads (presigned PUT flow) + uploader attribution for creator files
alter table public.product_files
  add column status text not null default 'ready' check (status in ('pending', 'ready')),
  add column uploaded_by uuid references auth.users(id) on delete set null;

-- ---------------------------------------------------------------- creator earnings (append-only ledger)

create table public.creator_earnings (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  kind text not null check (kind in ('sale', 'refund', 'payout')),
  product_id uuid references public.products(id) on delete set null,
  product_name text,
  order_id uuid references public.orders(id) on delete set null,
  order_item_id uuid references public.order_items(id) on delete set null,
  payout_id uuid,
  gross_cents int not null default 0,
  commission_cents int not null default 0,
  -- signed: sale > 0, refund < 0, payout < 0. Balance = sum(net_cents).
  net_cents int not null,
  created_at timestamptz not null default now(),
  check (kind <> 'sale' or (net_cents > 0 and gross_cents = commission_cents + net_cents)),
  check (kind <> 'refund' or (net_cents < 0 and gross_cents = commission_cents + net_cents)),
  check (kind <> 'payout' or net_cents < 0)
);
-- one sale row and at most one reversal per order item (fulfilment + refund are both idempotent)
create unique index creator_earnings_item_once on public.creator_earnings (order_item_id, kind) where order_item_id is not null;
create index creator_earnings_creator_idx on public.creator_earnings (creator_id, created_at desc);

create table public.creator_payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  amount_cents int not null check (amount_cents > 0),
  status text not null default 'requested' check (status in ('requested', 'paid', 'failed')),
  method text not null default 'paypal',
  destination text,
  note text,
  requested_at timestamptz not null default now(),
  processed_at timestamptz,
  processed_by uuid references auth.users(id) on delete set null
);
create index creator_payouts_creator_idx on public.creator_payouts (creator_id, requested_at desc);
create index creator_payouts_status_idx on public.creator_payouts (status, requested_at);

alter table public.creator_earnings
  add constraint creator_earnings_payout_fk foreign key (payout_id) references public.creator_payouts(id) on delete set null;

-- ---------------------------------------------------------------- reviews & reports (any product; required for creator trust)

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index product_reviews_product_idx on public.product_reviews (product_id, created_at desc);
create trigger product_reviews_updated before update on public.product_reviews for each row execute function public.set_updated_at();

create table public.product_reports (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('stolen_content', 'malware', 'misleading', 'inappropriate', 'other')),
  description text not null default '',
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  resolution_notes text,
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index product_reports_status_idx on public.product_reports (status, created_at desc);
create index product_reports_product_idx on public.product_reports (product_id);

-- ---------------------------------------------------------------- RLS

alter table public.creator_profiles enable row level security;
alter table public.creator_earnings enable row level security;
alter table public.creator_payouts enable row level security;
alter table public.product_reviews enable row level security;
alter table public.product_reports enable row level security;

-- storefront identity is public while active; creators manage their own row (not status/commission)
create policy creator_profiles_public on public.creator_profiles for select to anon, authenticated
  using (status = 'active' or user_id = auth.uid() or public.is_admin());
create policy creator_profiles_own_insert on public.creator_profiles for insert to authenticated
  with check (user_id = auth.uid() and status = 'active' and commission_bps = 1000);
create policy creator_profiles_own_update on public.creator_profiles for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and status = (select status from public.creator_profiles cp where cp.user_id = auth.uid())
    and commission_bps = (select commission_bps from public.creator_profiles cp where cp.user_id = auth.uid())
  );

-- creators can see their own drafts/pending products through the public keys
create policy products_creator_own on public.products for select to authenticated using (creator_id = auth.uid());

create policy creator_earnings_own on public.creator_earnings for select to authenticated
  using (creator_id = auth.uid() or public.is_admin());
create policy creator_payouts_own on public.creator_payouts for select to authenticated
  using (creator_id = auth.uid() or public.is_admin());

-- reviews: readable wherever the product is visible; verified buyers write their own
create policy product_reviews_public on public.product_reviews for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and (p.status = 'published' or p.creator_id = auth.uid() or public.is_admin())));
create policy product_reviews_own_write on public.product_reviews for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.entitlements e where e.user_id = auth.uid() and e.product_id = product_id and e.revoked_at is null)
    and not exists (select 1 from public.products p where p.id = product_id and p.creator_id = auth.uid())
  );
create policy product_reviews_own_update on public.product_reviews for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy product_reviews_own_delete on public.product_reviews for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- reports: file your own, read your own; admins read/manage everything
create policy product_reports_own_insert on public.product_reports for insert to authenticated
  with check (reporter_id = auth.uid());
create policy product_reports_read on public.product_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());
create policy product_reports_admin on public.product_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
