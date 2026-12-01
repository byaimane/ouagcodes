import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import { supabaseAnonKey, supabaseUrl } from '@/lib/env';

/**
 * Refresh the Supabase auth session inside middleware and copy refreshed
 * cookies onto the outgoing response. Safe no-op when Supabase is unconfigured.
 */
export async function updateSupabaseSession(request: NextRequest, response: NextResponse): Promise<NextResponse> {
  const url = supabaseUrl();
  const key = supabaseAnonKey();
  if (!url || !key || url.includes('placeholder')) return response;

  try {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    await supabase.auth.getUser();
  } catch {
    // Never let auth refresh break routing.
  }
  return response;
}
