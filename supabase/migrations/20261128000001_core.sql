-- WKeyClub core schema
-- Target: Supabase Postgres (15+). Locally, scripts/db-setup.mjs creates a minimal `auth` schema stub
-- (auth.users, auth.uid(), roles anon/authenticated/service_role) so this file applies unchanged.
--
-- Access model:
--   * The Next.js server talks to Postgres directly (DATABASE_URL, a privileged role) and performs
--     authorization in code (src/server/*). This is the primary path.
--   * RLS is enabled on every table as defense in depth: if the anon/authenticated keys are ever used
--     from a browser, users can only reach their own rows and published catalog data.

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ---------------------------------------------------------------- helpers

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email citext,
  display_name text,
  avatar_url text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  marketing_opt_in boolean not null default false,
  -- cross-product identity (ChatClipThat) — see docs/INTEGRATIONS.md
  external_ids jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------------------------------------------------------------- user assets (uploads + exports)

create table public.user_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('upload', 'export', 'brand', 'cutout')),
  status text not null default 'ready' check (status in ('pending', 'ready', 'rejected', 'deleted')),
  storage_key text not null unique,
  filename text,
  mime text not null,
  bytes bigint not null default 0,
  width int,
  height int,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index user_assets_user_idx on public.user_assets (user_id, created_at desc);

-- ---------------------------------------------------------------- brand vault

create table public.brand_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  is_default boolean not null default true,
  -- BrandProfileSchema from @wkey/templates (validated in code)
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index brand_profiles_one_default on public.brand_profiles (user_id) where is_default;
create trigger brand_profiles_updated before update on public.brand_profiles for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- catalog

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  tagline text not null default '',
  description text not null default '',
  parent_id uuid references public.categories(id) on delete set null,
  sort int not null default 0,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now()
);

create table public.templates (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{2,80}$'),
  version int not null default 1,
  kind text not null,
  style text not null,
  name text not null,
  tier text not null default 'premium' check (tier in ('free', 'premium')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  -- full Template JSON (validated with @wkey/templates before insert)
  definition jsonb not null,
  preview_url text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index templates_kind_idx on public.templates (kind, status);
create trigger templates_updated before update on public.templates for each row execute function public.set_updated_at();

-- immutable history: every published version is kept so projects pinned to old versions still render
create table public.template_versions (
  template_id text not null references public.templates(id) on delete cascade,
  version int not null,
  definition jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (template_id, version)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  tagline text not null default '',
  description text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  kind text not null check (kind in ('template', 'template_pack', 'asset_pack', 'widget', 'document', 'bundle')),
  style text,
  price_cents int not null default 0 check (price_cents >= 0),
  compare_at_cents int check (compare_at_cents is null or compare_at_cents >= 0),
  currency text not null default 'usd',
  is_free boolean generated always as (price_cents = 0) stored,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  featured boolean not null default false,
  sort int not null default 0,
  platforms text[] not null default '{}',
  included text[] not null default '{}',
  -- [{url, alt, kind:'image'|'video'}]
  media jsonb not null default '[]'::jsonb,
  -- which tool opens this product's templates, e.g. 'thumbnail', 'stream-screens'
  tool text,
  install_guide text,
  license_type text not null default 'standard' check (license_type in ('standard', 'extended')),
  membership_included boolean not null default true,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index products_category_idx on public.products (category_id, status);
create index products_status_idx on public.products (status, featured, sort);
create trigger products_updated before update on public.products for each row execute function public.set_updated_at();

-- product → templates it unlocks
create table public.product_templates (
  product_id uuid not null references public.products(id) on delete cascade,
  template_id text not null references public.templates(id) on delete cascade,
  primary key (product_id, template_id)
);
create index product_templates_template_idx on public.product_templates (template_id);

-- product → downloadable files (asset packs, documents, OBS scene collections)
create table public.product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_key text not null,
  filename text not null,
  mime text not null,
  bytes bigint not null default 0,
  version int not null default 1,
  created_at timestamptz not null default now()
);

-- bundle → included products
create table public.bundle_items (
  bundle_id uuid not null references public.products(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  primary key (bundle_id, product_id),
  check (bundle_id <> product_id)
);

-- ---------------------------------------------------------------- commerce

create table public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code citext not null unique,
  description text not null default '',
  kind text not null check (kind in ('percent', 'fixed')),
  amount int not null check (amount > 0),
  min_subtotal_cents int not null default 0,
  max_redemptions int,
  redemptions int not null default 0,
  per_user_limit int not null default 1,
  -- null = applies to every product
  product_ids uuid[],
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or amount <= 100)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  email citext,
  status text not null default 'pending' check (status in ('pending', 'paid', 'fulfilled', 'failed', 'expired', 'refunded')),
  provider text not null default 'stripe' check (provider in ('stripe', 'free', 'dev', 'admin')),
  currency text not null default 'usd',
  subtotal_cents int not null default 0,
  discount_cents int not null default 0,
  total_cents int not null default 0,
  promo_code_id uuid references public.promo_codes(id),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  -- attribution (utm, referrer, chatclipthat cross-promo)
  attribution jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  fulfilled_at timestamptz,
  refunded_at timestamptz
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  name text not null,
  unit_price_cents int not null,
  discount_cents int not null default 0,
  total_cents int not null,
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  source text not null check (source in ('purchase', 'free', 'grant', 'membership', 'bundle')),
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, product_id)
);
create index entitlements_user_idx on public.entitlements (user_id) where revoked_at is null;

-- future membership (architected, not sold yet)
create table public.memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null,
  status text not null check (status in ('trialing', 'active', 'past_due', 'canceled')),
  stripe_customer_id text,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- webhook idempotency: every provider event is recorded once
create table public.payment_events (
  id text primary key,
  provider text not null default 'stripe',
  type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);

-- ---------------------------------------------------------------- creator tools

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id text not null references public.templates(id) on delete restrict,
  template_version int not null,
  tool text not null,
  name text not null default 'Untitled',
  -- ProjectDocument from @wkey/templates
  document jsonb not null,
  preview_asset_id uuid references public.user_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index projects_user_idx on public.projects (user_id, updated_at desc) where deleted_at is null;
create trigger projects_updated before update on public.projects for each row execute function public.set_updated_at();

create table public.export_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  template_id text not null,
  artboard_id text not null,
  format text not null check (format in ('png', 'jpg', 'webp', 'pdf', 'zip')),
  scale numeric(4,2) not null default 1,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'canceled')),
  -- snapshot of resolved input so the worker is deterministic
  input jsonb not null,
  output_asset_id uuid references public.user_assets(id) on delete set null,
  error text,
  attempts int not null default 0,
  render_ms int,
  output_pixels bigint,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index export_jobs_queue_idx on public.export_jobs (status, created_at) where status in ('queued', 'running');
create index export_jobs_user_idx on public.export_jobs (user_id, created_at desc);

-- hosted OBS browser sources (widgets + overlays)
create table public.browser_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('widget', 'overlay', 'screen')),
  widget_type text,
  name text not null default 'Untitled source',
  project_id uuid references public.projects(id) on delete cascade,
  -- widget config / runtime data (goal current, rotator items, ...)
  config jsonb not null default '{}'::jsonb,
  -- unguessable public token used in the OBS URL
  token text not null unique,
  enabled boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index browser_sources_user_idx on public.browser_sources (user_id);
create trigger browser_sources_updated before update on public.browser_sources for each row execute function public.set_updated_at();

create table public.media_kits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  published boolean not null default false,
  template_id text,
  -- MediaKitData (self-reported creator data; never synthesized)
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index media_kits_user_idx on public.media_kits (user_id);
create trigger media_kits_updated before update on public.media_kits for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- ops: analytics, AI cost, rate limits

create table public.analytics_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  anon_id text,
  name text not null,
  path text,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index analytics_events_name_idx on public.analytics_events (name, created_at desc);
create index analytics_events_created_idx on public.analytics_events (created_at desc);

create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  feature text not null,
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_micros bigint not null default 0,
  created_at timestamptz not null default now()
);
create index ai_usage_user_idx on public.ai_usage (user_id, created_at desc);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

-- ---------------------------------------------------------------- RLS (defense in depth)

alter table public.profiles enable row level security;
alter table public.user_assets enable row level security;
alter table public.brand_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.templates enable row level security;
alter table public.template_versions enable row level security;
alter table public.products enable row level security;
alter table public.product_templates enable row level security;
alter table public.product_files enable row level security;
alter table public.bundle_items enable row level security;
alter table public.promo_codes enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.entitlements enable row level security;
alter table public.memberships enable row level security;
alter table public.payment_events enable row level security;
alter table public.projects enable row level security;
alter table public.export_jobs enable row level security;
alter table public.browser_sources enable row level security;
alter table public.media_kits enable row level security;
alter table public.analytics_events enable row level security;
alter table public.ai_usage enable row level security;
alter table public.rate_limits enable row level security;

-- own rows
create policy profiles_self_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles p where p.id = auth.uid()));

create policy user_assets_own on public.user_assets for select to authenticated using (user_id = auth.uid());
create policy brand_own on public.brand_profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy projects_own on public.projects for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy export_jobs_own on public.export_jobs for select to authenticated using (user_id = auth.uid());
create policy browser_sources_own on public.browser_sources for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy media_kits_own on public.media_kits for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy media_kits_public on public.media_kits for select to anon, authenticated using (published);
create policy orders_own on public.orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy order_items_own on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin()))
);
create policy entitlements_own on public.entitlements for select to authenticated using (user_id = auth.uid());
create policy memberships_own on public.memberships for select to authenticated using (user_id = auth.uid());

-- public catalog (published only)
create policy categories_public on public.categories for select to anon, authenticated using (true);
create policy products_public on public.products for select to anon, authenticated using (status = 'published' or public.is_admin());
create policy templates_public on public.templates for select to anon, authenticated using (status = 'published' or public.is_admin());
create policy product_templates_public on public.product_templates for select to anon, authenticated using (true);
create policy bundle_items_public on public.bundle_items for select to anon, authenticated using (true);

-- admin-only writes from a browser client (server uses privileged connection)
create policy products_admin on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy templates_admin on public.templates for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy categories_admin on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy promo_admin on public.promo_codes for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- product_files, payment_events, analytics_events, ai_usage, rate_limits, template_versions:
-- no policies → unreachable via anon/authenticated keys; server-only.

-- ---------------------------------------------------------------- new-user hook (Supabase): create profile row

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
