-- Physical merch orders. Paid on wkeyclub.com through Stripe Checkout, then forwarded to the
-- WooCommerce store that Tapstitch fulfils from. Server-only table (RLS on, no policies).
create table public.merch_orders (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending', 'paid', 'forwarded', 'expired', 'failed', 'refunded')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  currency text not null default 'usd',
  subtotal_cents integer not null check (subtotal_cents >= 0),
  shipping_cents integer not null check (shipping_cents >= 0),
  -- server-priced lines: [{ productId, variationId, quantity, unitCents, name }]
  items jsonb not null,
  email text,
  woo_order_id bigint,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index merch_orders_pi_idx on public.merch_orders (stripe_payment_intent_id);
alter table public.merch_orders enable row level security;
