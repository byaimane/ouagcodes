-- ============================================================================
-- 0003: Admin-managed offers + payment methods
--   admin-only reads/writes via service role; public rendering is done by
--   server components using the service role (no anon/authenticated policies).
-- ============================================================================

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text,
  price_cents integer not null default 0 check (price_cents >= 0),
  currency text not null default 'usd',
  billing_period text not null default 'one_time'
    check (billing_period in ('one_time', 'monthly', 'yearly')),
  features text[] not null default '{}',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'paypal'
    check (kind in ('paypal', 'bank', 'card', 'crypto', 'other')),
  label text not null check (char_length(btrim(label)) between 1 and 120),
  instructions text,
  -- kind-specific fields. paypal: { paypal_business | paypal_email, paypal_sandbox, hosted_button_id }
  details jsonb not null default '{}'::jsonb,
  payment_url text, -- external checkout / payment link
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_offers_active_sort on public.offers (is_active, sort_order);
create index if not exists idx_payment_methods_active_sort on public.payment_methods (is_active, sort_order);

alter table public.offers enable row level security;
alter table public.payment_methods enable row level security;

-- no anon/authenticated policies: only the service role (admin APIs / server
-- components) can read or write. Admin identity is enforced in application code.

drop trigger if exists trg_offers_updated_at on public.offers;
create trigger trg_offers_updated_at before update on public.offers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_payment_methods_updated_at on public.payment_methods;
create trigger trg_payment_methods_updated_at before update on public.payment_methods
  for each row execute function public.set_updated_at();

grant all on public.offers, public.payment_methods to service_role;
