-- ============================================================================
-- 0005: Social features — follows, likes, blog, testimonials, contact, audit
-- ============================================================================

-- ----------------------------------------------------------------------------
-- follows : user A follows user B (portfolio owner)
-- ----------------------------------------------------------------------------
create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (follower_id, following_id)
);

create index if not exists idx_follows_follower on public.follows (follower_id);
create index if not exists idx_follows_following on public.follows (following_id);

-- ----------------------------------------------------------------------------
-- likes : user likes a portfolio or a project
-- ----------------------------------------------------------------------------
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('portfolio', 'project')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create index if not exists idx_likes_user on public.likes (user_id);
create index if not exists idx_likes_target on public.likes (target_type, target_id);

-- ----------------------------------------------------------------------------
-- blog_posts : per-portfolio blog posts
-- ----------------------------------------------------------------------------
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  slug text not null check (char_length(btrim(slug)) between 1 and 200),
  body text not null,
  cover_image text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portfolio_id, slug)
);

create index if not exists idx_blog_posts_portfolio on public.blog_posts (portfolio_id);
create index if not exists idx_blog_posts_slug on public.blog_posts (portfolio_id, slug);

-- ----------------------------------------------------------------------------
-- testimonials : endorsements shown on a portfolio
-- ----------------------------------------------------------------------------
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  author_name text not null,
  author_handle text,
  author_avatar text,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  rating integer not null default 5 check (rating between 1 and 5),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_testimonials_portfolio on public.testimonials (portfolio_id);

-- ----------------------------------------------------------------------------
-- contact_messages : messages sent from a portfolio contact form
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  name text not null,
  email text not null,
  subject text not null,
  message text not null check (char_length(btrim(message)) between 1 and 5000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_contact_messages_portfolio on public.contact_messages (portfolio_id);

-- ----------------------------------------------------------------------------
-- audit_log : who did what in the admin area
-- ----------------------------------------------------------------------------
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  meta jsonb not null default '{}'::jsonb,
  ip text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_log_actor on public.audit_log (actor_id);
create index if not exists idx_audit_log_created on public.audit_log (created_at desc);

-- ----------------------------------------------------------------------------
-- project_comments : comments on projects (directory + portfolio pages)
-- ----------------------------------------------------------------------------
create table if not exists public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.synced_projects(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_project_comments_project on public.project_comments (project_id, created_at asc);

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.follows enable row level security;
alter table public.likes enable row level security;
alter table public.blog_posts enable row level security;
alter table public.testimonials enable row level security;
alter table public.contact_messages enable row level security;
alter table public.audit_log enable row level security;
alter table public.project_comments enable row level security;

-- follows: public read; owners manage own
create policy "follows_public_read" on public.follows for select using (true);
create policy "follows_owner_write" on public.follows for all
  using ((select auth.uid()) = follower_id)
  with check ((select auth.uid()) = follower_id);

-- likes: public read; owners manage own
create policy "likes_public_read" on public.likes for select using (true);
create policy "likes_owner_write" on public.likes for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- blog_posts: published public read; portfolio owner manages
create policy "blog_posts_public_read" on public.blog_posts for select
  using (published = true);
create policy "blog_posts_owner_write" on public.blog_posts for all
  using (
    exists (
      select 1 from public.portfolios p
      where p.id = blog_posts.portfolio_id and p.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.portfolios p
      where p.id = blog_posts.portfolio_id and p.user_id = (select auth.uid())
    )
  );

-- testimonials: published public read; portfolio owner manages
create policy "testimonials_public_read" on public.testimonials for select
  using (is_published = true);
create policy "testimonials_owner_write" on public.testimonials for all
  using (
    exists (
      select 1 from public.portfolios p
      where p.id = testimonials.portfolio_id and p.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.portfolios p
      where p.id = testimonials.portfolio_id and p.user_id = (select auth.uid())
    )
  );

-- contact_messages: owner reads own; anyone inserts
create policy "contact_messages_public_insert" on public.contact_messages for insert with check (true);
create policy "contact_messages_owner_read" on public.contact_messages for select
  using (
    exists (
      select 1 from public.portfolios p
      where p.id = contact_messages.portfolio_id and p.user_id = (select auth.uid())
    )
  );

-- audit_log: service_role only (app writes directly; no client policies)
-- project_comments: public read; author manages own
create policy "project_comments_public_read" on public.project_comments for select using (true);
create policy "project_comments_owner_write" on public.project_comments for all
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

grant all on public.follows, public.likes, public.blog_posts, public.testimonials,
  public.contact_messages, public.audit_log, public.project_comments to service_role;
grant select on public.follows, public.likes, public.blog_posts, public.testimonials,
  public.project_comments to anon, authenticated;
grant insert on public.contact_messages, public.project_comments to anon, authenticated;
grant insert on public.follows, public.likes to authenticated;
