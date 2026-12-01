-- ============================================================================
-- 0004: admin flag on profiles (in addition to admin-email matching)
-- ============================================================================
alter table public.profiles add column if not exists is_admin boolean not null default false;
