import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseAdminConfigured, supabaseServiceKey, supabaseUrl } from '@/lib/env';

let adminSingleton: SupabaseClient | null = null;

/**
 * Service-role Supabase client. BYPASSES Row-Level Security.
 * Server-only. Returns null when not configured. Never expose to the client.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  if (!isSupabaseAdminConfigured()) return null;
  if (adminSingleton) return adminSingleton;
  adminSingleton = createClient(supabaseUrl(), supabaseServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return adminSingleton;
}
