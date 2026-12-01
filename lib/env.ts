// ============================================================================
// Environment access with safe fallbacks. Never throws at import time.
// ============================================================================

export const ROOT_DOMAIN =
  (process.env.NEXT_PUBLIC_ROOT_DOMAIN || process.env.OUAG_ROOT_DOMAIN || 'ouag.codes')
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase();

export const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `http://localhost:3000`)
).replace(/\/$/, '');

export const CNAME_TARGET = (process.env.NEXT_PUBLIC_CNAME_TARGET || `cname.${ROOT_DOMAIN}`).toLowerCase();

export function supabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || '';
}

export function supabaseAnonKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  );
}

export function supabaseServiceKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
}

export function isSupabaseConfigured(): boolean {
  const url = supabaseUrl();
  return Boolean(url && supabaseAnonKey() && !url.includes('your-project-ref'));
}

export function isSupabaseAdminConfigured(): boolean {
  const url = supabaseUrl();
  return Boolean(url && supabaseServiceKey() && !url.includes('your-project-ref'));
}

export function isRedisConfigured(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || '';
  return Boolean(url.startsWith('https://') && token && !url.includes('your-redis'));
}

/** Synced provider cache TTL, clamped to the 1h..6h window required. */
export function syncCacheTtlSeconds(): number {
  const raw = Number(process.env.SYNC_CACHE_TTL_SECONDS ?? '3600');
  if (!Number.isFinite(raw)) return 3600;
  return Math.min(6 * 3600, Math.max(3600, Math.floor(raw)));
}

export const GITLAB_BASE_URL = (process.env.GITLAB_BASE_URL || 'https://gitlab.com/api/v4').replace(/\/$/, '');
