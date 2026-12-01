-- ============================================================================
-- OUAGcodes (ouag.codes) — Portfolio & Technical Resume SaaS
-- PostgreSQL 15+ / Supabase. Clean migration with Row-Level Security.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.plan_tier as enum ('free', 'pro');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.theme_id as enum (
    'minimal-dark', 'terminal-hacker', 'bento-grid', 'editorial-light'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.git_provider as enum ('github', 'gitlab');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Reserved system subdomains (cannot be claimed by users)
-- ----------------------------------------------------------------------------
create or replace function public.is_reserved_subdomain(name text)
returns boolean
language sql
immutable
as $$
  select lower(coalesce(name, '')) = any (array[
    -- explicitly required
    'www', 'api', 'app', 'admin', 'docs', 'mail', 'blog',
    -- operational / infra
    'root', 'system', 'internal', 'private', 'public', 'static', 'assets', 'cdn',
    'img', 'images', 'media', 'files', 'download', 'downloads', 'ftp', 'smtp',
    'ns1', 'ns2', 'mx', 'cname', 'verify', 'webhook', 'webhooks', 'oauth', 'sso',
    'auth', 'login', 'logout', 'signup', 'signin', 'account', 'accounts',
    'security', 'status', 'support', 'help', 'legal', 'privacy', 'terms',
    'billing', 'pay', 'payments', 'checkout', 'dev', 'staging', 'test', 'preview',
    'dashboard', 'console', 'manage', 'portal', 'home', 'me', 'id', 'rest',
    'graphql', 'rpc', 'site', 'portfolio', 'ouag', 'ouagcodes'
  ]);
$$;

-- ----------------------------------------------------------------------------
-- profiles : 1:1 with auth.users
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique
    check (char_length(username) between 1 and 39
           and username ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
           and not public.is_reserved_subdomain(username)),
  full_name text,
  headline text,
  bio text,
  location text,
  avatar_url text,
  plan_tier public.plan_tier not null default 'free',
  stripe_customer_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- portfolios : 1:1 with profile
-- ----------------------------------------------------------------------------
-- helper used in check constraint below
create or replace function public.cname_target_domain()
returns text language sql immutable as $$ select 'cname.ouag.codes' $$;

create table if not exists public.portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  subdomain text not null unique
    check (char_length(subdomain) between 1 and 39
           and subdomain ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
           and not public.is_reserved_subdomain(subdomain)),
  custom_domain text unique
    check (custom_domain is null or (
      custom_domain = lower(custom_domain)
      and custom_domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
      and custom_domain not like '%.' || public.cname_target_domain()
    )),
  custom_domain_verified boolean not null default false,
  custom_domain_verification_token text,
  theme_id public.theme_id not null default 'bento-grid',
  accent_color text not null default '#6366f1' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  is_published boolean not null default true,
  social_links jsonb not null default '{}'::jsonb,
  work_experience jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  -- normalized provider data cached in PostgreSQL (also mirrored in Redis)
  provider public.git_provider,
  provider_username text,
  synced_profile jsonb not null default '{}'::jsonb,
  sync_stats jsonb not null default '{}'::jsonb,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- synced_projects
-- ----------------------------------------------------------------------------
create table if not exists public.synced_projects (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  provider public.git_provider not null,
  repo_id text not null,
  name text not null,
  description text,
  repo_url text not null,
  live_demo_url text,
  stars integer not null default 0 check (stars >= 0),
  forks integer not null default 0 check (forks >= 0),
  primary_language text,
  topics text[] not null default '{}',
  is_featured boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portfolio_id, provider, repo_id)
);

-- ----------------------------------------------------------------------------
-- oauth_tokens : encrypted per-user provider tokens (never exposed to clients)
-- ----------------------------------------------------------------------------
create table if not exists public.oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider public.git_provider not null,
  access_token_encrypted text not null,
  refresh_token_encrypted text,
  provider_username text,
  scope text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_profiles_username on public.profiles (username);
create index if not exists idx_profiles_stripe_customer on public.profiles (stripe_customer_id);
create unique index if not exists idx_portfolios_subdomain on public.portfolios (subdomain);
create unique index if not exists idx_portfolios_custom_domain
  on public.portfolios (custom_domain) where custom_domain is not null;
create index if not exists idx_portfolios_custom_domain_verified
  on public.portfolios (custom_domain) where custom_domain_verified = true;
create index if not exists idx_portfolios_published on public.portfolios (is_published);
create index if not exists idx_synced_projects_portfolio
  on public.synced_projects (portfolio_id, is_featured desc, display_order asc);
create index if not exists idx_synced_projects_order
  on public.synced_projects (portfolio_id, display_order asc);

-- ----------------------------------------------------------------------------
-- updated_at trigger
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_portfolios_updated_at on public.portfolios;
create trigger trg_portfolios_updated_at before update on public.portfolios
  for each row execute function public.set_updated_at();

drop trigger if exists trg_synced_projects_updated_at on public.synced_projects;
create trigger trg_synced_projects_updated_at before update on public.synced_projects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_oauth_tokens_updated_at on public.oauth_tokens;
create trigger trg_oauth_tokens_updated_at before update on public.oauth_tokens
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Auto-provision profile + portfolio on signup (GitHub / GitLab OAuth)
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  candidate text;
  n int := 0;
  provider text;
  provider_username text;
begin
  provider := coalesce(new.raw_app_meta_data->>'provider', new.raw_user_meta_data->>'provider');
  provider_username := coalesce(
    nullif(new.raw_user_meta_data->>'user_name', ''),
    nullif(new.raw_user_meta_data->>'preferred_username', ''),
    nullif(new.raw_user_meta_data->>'nickname', ''),
    nullif(new.raw_user_meta_data->>'login', ''),
    nullif(new.raw_user_meta_data->>'username', '')
  );

  base := lower(regexp_replace(
    coalesce(
      provider_username,
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'user'
    ),
    '[^a-z0-9-]+', '-', 'g'));
  base := regexp_replace(base, '(^-+|-+$)', '', 'g');
  if base = '' or public.is_reserved_subdomain(base) then
    base := 'user-' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  if char_length(base) > 39 then base := substr(base, 1, 39); end if;

  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := substr(base, 1, greatest(1, 39 - char_length(n::text) - 1)) || '-' || n::text;
  end loop;

  insert into public.profiles (id, username, full_name, avatar_url)
  values (
    new.id,
    candidate,
    nullif(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), ''),
    nullif(coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'), '')
  )
  on conflict (id) do nothing;

  insert into public.portfolios (user_id, subdomain, provider, provider_username)
  values (
    new.id,
    candidate,
    case when provider in ('github', 'gitlab') then provider::public.git_provider else null end,
    provider_username
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- Row-Level Security
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.portfolios enable row level security;
alter table public.synced_projects enable row level security;
alter table public.oauth_tokens enable row level security;

-- profiles: world-readable (public portfolios need them); only owner can mutate.
create policy "profiles_public_read" on public.profiles for select using (true);
create policy "profiles_owner_insert" on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
create policy "profiles_owner_update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- portfolios: published are world-readable; owner always reads; owner mutates own.
create policy "portfolios_public_read" on public.portfolios for select
  using (is_published = true);
create policy "portfolios_owner_read" on public.portfolios for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "portfolios_owner_insert" on public.portfolios for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "portfolios_owner_update" on public.portfolios for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "portfolios_owner_delete" on public.portfolios for delete to authenticated
  using ((select auth.uid()) = user_id);

-- synced_projects: readable when parent portfolio is published (or owner); owner manages.
create policy "synced_projects_public_read" on public.synced_projects for select
  using (exists (
    select 1 from public.portfolios p
    where p.id = synced_projects.portfolio_id and p.is_published = true
  ));
create policy "synced_projects_owner_read" on public.synced_projects for select to authenticated
  using (exists (
    select 1 from public.portfolios p
    where p.id = synced_projects.portfolio_id and p.user_id = (select auth.uid())
  ));
create policy "synced_projects_owner_write" on public.synced_projects for all to authenticated
  using (exists (
    select 1 from public.portfolios p
    where p.id = synced_projects.portfolio_id and p.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.portfolios p
    where p.id = synced_projects.portfolio_id and p.user_id = (select auth.uid())
  ));

-- oauth_tokens: NEVER readable by clients. Only service_role (bypasses RLS) touches it.
-- No SELECT/INSERT/UPDATE policy for anon/authenticated => deny by default.

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.portfolios, public.synced_projects to anon, authenticated;
grant insert, update, delete on public.profiles, public.portfolios, public.synced_projects to authenticated;
grant all on public.profiles, public.portfolios, public.synced_projects, public.oauth_tokens to service_role;
