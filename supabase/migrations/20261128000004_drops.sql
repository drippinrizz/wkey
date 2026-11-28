-- Monthly limited-time "drops".
-- A drop is a time-boxed release (one per month) of templates/assets. Products are linked to a drop
-- through the drop_products join table, each with its own availability window, so the same product can
-- appear in a future re-drop and the catalog can show "available until <date>".
--
-- Access model (matches supabase/migrations/20261128000001_core.sql):
--   * The Next.js server writes through the privileged DATABASE_URL role and authorizes in code.
--   * RLS is defense in depth. Publicly visible drops (active or ended) and their memberships are
--     readable by the anon/authenticated keys; scheduled (not-yet-live) drops stay hidden until active.
--     Writes are admin-only from a browser client, exactly like public.products.

-- ---------------------------------------------------------------- drops

create table public.drops (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  theme text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'active', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index drops_status_idx on public.drops (status, starts_at desc);
create trigger drops_updated before update on public.drops for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- drop → products (with availability window)

-- available_from / available_until are per-membership overrides; when null the app falls back to the
-- parent drop's starts_at / ends_at. Deleting a drop removes its memberships, not the products.
create table public.drop_products (
  drop_id uuid not null references public.drops(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  available_from timestamptz,
  available_until timestamptz,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  primary key (drop_id, product_id),
  check (available_until is null or available_from is null or available_until > available_from)
);
create index drop_products_product_idx on public.drop_products (product_id);

-- ---------------------------------------------------------------- RLS

alter table public.drops enable row level security;
alter table public.drop_products enable row level security;

-- public read: live or finished drops (scheduled ones are hidden until they go active); admins see all
create policy drops_public on public.drops for select to anon, authenticated
  using (status in ('active', 'ended') or public.is_admin());

-- memberships are visible only when their parent drop is publicly visible
create policy drop_products_public on public.drop_products for select to anon, authenticated
  using (exists (
    select 1 from public.drops d
    where d.id = drop_id and (d.status in ('active', 'ended') or public.is_admin())
  ));

-- admin-only writes from a browser client (the server uses the privileged connection)
create policy drops_admin on public.drops for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy drop_products_admin on public.drop_products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
