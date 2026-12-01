import type { SupabaseClient, User } from '@supabase/supabase-js';
import { notFound, redirect } from 'next/navigation';
import { getServerUser } from './supabase/server';
import { createSupabaseAdminClient } from './supabase/admin';

// ============================================================================
// Admin authorization. Admins are identified by email address.
//   ADMIN_EMAILS="a@x.com,b@y.com" (comma-separated, case-insensitive)
//   built-in defaults below
// ============================================================================

export const BUILTIN_ADMIN_EMAILS = ['archtict@ouag.codes', 'arctic@ouag.codes'];

export function adminEmails(): string[] {
  const fromEnv = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set([...fromEnv, ...BUILTIN_ADMIN_EMAILS.map((e) => e.toLowerCase())])];
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return adminEmails().includes(email.trim().toLowerCase());
}

/** Bulletproof admin matching: verified auth email OR admin flag OR explicit user id. */
export function adminUserIds(): string[] {
  return (process.env.ADMIN_USER_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface AdminContext {
  user: User;
  admin: SupabaseClient;
}

/** Returns admin context (session user + service-role client) or null. */
export async function requireAdmin(): Promise<AdminContext | null> {
  const { user } = await getServerUser();
  if (!user) return null;
  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  // 1) verified Supabase auth email (system-managed; NOT user_metadata)
  let ok = isAdminEmail(user.email);
  // 2) explicit user id allowlist
  if (!ok && adminUserIds().includes(user.id)) ok = true;
  // 3) DB flag on the profile
  if (!ok) {
    const { data } = await admin.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
    ok = Boolean((data as { is_admin?: boolean } | null)?.is_admin);
  }
  if (!ok) return null;
  return { user, admin };
}

/**
 * Page-level guard: unsigned -> /admin/login; signed-in non-admin -> 404
 * (doesn't reveal the admin area). Returns the admin context.
 */
export async function requireAdminPage(): Promise<AdminContext> {
  const { user } = await getServerUser();
  if (!user) redirect('/admin/login');
  const ctx = await requireAdmin();
  if (!ctx) notFound();
  return ctx;
}

export interface AdminUserRow {
  id: string;
  email: string | null;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  provider: string | null;
  portfolio_subdomain: string | null;
  portfolio_published: boolean | null;
  plan_tier: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  banned_until: string | null;
  is_banned: boolean;
  is_admin: boolean;
}

/** List auth users merged with profiles + portfolios, newest first. */
export async function listAdminUsers(
  admin: SupabaseClient,
  opts: { page?: number; perPage?: number; q?: string } = {},
): Promise<AdminUserRow[]> {
  const page = Math.max(1, opts.page ?? 1);
  const perPage = Math.min(1000, Math.max(1, opts.perPage ?? 200));
  const { data } = await admin.auth.admin.listUsers({ page, perPage });
  const users = data?.users ?? [];

  const ids = users.map((u) => u.id);
  const { data: profiles } = ids.length
    ? await admin.from('profiles').select('id,username,full_name,avatar_url,plan_tier,is_admin').in('id', ids)
    : { data: [] as Array<Record<string, unknown>> };
  const { data: portfolios } = ids.length
    ? await admin.from('portfolios').select('user_id,subdomain,is_published,provider').in('user_id', ids)
    : { data: [] as Array<Record<string, unknown>> };

  const pMap = new Map<string, Record<string, unknown>>((profiles ?? []).map((p) => [String(p.id), p]));
  const pfMap = new Map<string, Record<string, unknown>>((portfolios ?? []).map((p) => [String(p.user_id), p]));
  const admins = adminEmails();
  const q = (opts.q ?? '').trim().toLowerCase();

  return users
    .map((u) => {
      const prof = pMap.get(u.id) ?? {};
      const pf = pfMap.get(u.id) ?? {};
      const bannedUntil = (u as { banned_until?: string | null }).banned_until ?? null;
      return {
        id: u.id,
        email: u.email ?? null,
        username: (prof.username as string) ?? null,
        full_name: (prof.full_name as string) ?? null,
        avatar_url: (prof.avatar_url as string) ?? null,
        provider: (u.app_metadata?.provider as string) ?? null,
        portfolio_subdomain: (pf.subdomain as string) ?? null,
        portfolio_published: (pf.is_published as boolean) ?? null,
        plan_tier: (prof.plan_tier as string) ?? null,
        created_at: u.created_at ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
        banned_until: bannedUntil,
        is_banned: Boolean(bannedUntil && new Date(bannedUntil) > new Date()),
        is_admin: prof.is_admin === true || admins.includes((u.email ?? '').toLowerCase()),
      };
    })
    .filter((u) =>
      !q
        ? true
        : (u.email ?? '').toLowerCase().includes(q) ||
          (u.username ?? '').toLowerCase().includes(q) ||
          (u.full_name ?? '').toLowerCase().includes(q) ||
          (u.portfolio_subdomain ?? '').toLowerCase().includes(q),
    )
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}
