-- ============================================================================
-- 0002: Discussion board (threads + replies) + manual repo/project entries
-- ============================================================================

-- ----------------------------------------------------------------------------
-- provider: allow hand-added repos/projects (provider = 'manual')
-- ----------------------------------------------------------------------------
alter type public.git_provider add value if not exists 'manual';

-- ----------------------------------------------------------------------------
-- board_threads : public discussion board
-- ----------------------------------------------------------------------------
create table if not exists public.board_threads (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 12000),
  tags text[] not null default '{}',
  reply_count integer not null default 0,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.board_replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.board_threads(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_board_threads_activity
  on public.board_threads (last_activity_at desc);
create index if not exists idx_board_threads_author
  on public.board_threads (author_id);
create index if not exists idx_board_replies_thread
  on public.board_replies (thread_id, created_at asc);

alter table public.board_threads enable row level security;
alter table public.board_replies enable row level security;

-- Public read. ALL writes go through /api/board/* which authenticates the
-- session and then writes with the service role (defence in depth: no client
-- insert/update/delete policies exist, so PostgREST writes are denied).
create policy "board_threads_public_read" on public.board_threads for select
  using (true);
create policy "board_replies_public_read" on public.board_replies for select
  using (true);

drop trigger if exists trg_board_threads_updated_at on public.board_threads;
create trigger trg_board_threads_updated_at before update on public.board_threads
  for each row execute function public.set_updated_at();

drop trigger if exists trg_board_replies_updated_at on public.board_replies;
create trigger trg_board_replies_updated_at before update on public.board_replies
  for each row execute function public.set_updated_at();

grant usage on schema public to anon, authenticated;
grant select on public.board_threads, public.board_replies to anon, authenticated;
grant all on public.board_threads, public.board_replies to service_role;
