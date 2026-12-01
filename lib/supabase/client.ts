'use client';

import { createBrowserClient } from '@supabase/ssr';
import { supabaseAnonKey, supabaseUrl } from '@/lib/env';

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

/** Browser Supabase client (anon key; RLS enforced server-side). */
export function createSupabaseBrowserClient() {
  if (browserClient) return browserClient;
  browserClient = createBrowserClient(
    supabaseUrl() || 'https://placeholder.supabase.co',
    supabaseAnonKey() || 'placeholder-anon-key',
  );
  return browserClient;
}
