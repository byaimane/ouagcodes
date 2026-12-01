import { cookies } from 'next/headers';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { supabaseAnonKey, supabaseUrl } from '@/lib/env';

/**
 * Per-request server Supabase client bound to the user's session cookies.
 * Uses the anon key; Row-Level Security applies.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(
    supabaseUrl() || 'https://placeholder.supabase.co',
    supabaseAnonKey() || 'placeholder-anon-key',
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component render pass; safe to ignore.
          }
        },
      },
    },
  );
}

/** Convenience: current authenticated user or null. */
export async function getServerUser() {
  const supabase = await createSupabaseServerClient();
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) return { supabase, user: null as null };
    return { supabase, user: data.user };
  } catch {
    return { supabase, user: null as null };
  }
}
