import { createSupabaseBrowserClient } from './supabase/client';
import { APP_URL } from './env';
import type { Provider } from '@/types/portfolio';

// ============================================================================
// Supabase Auth — GitHub + GitLab OAuth
//   GitHub scopes: read:user, public_repo   (as required)
//   GitLab scopes: read_user, read_api, read_repository
// ============================================================================

export const GITHUB_SCOPES = 'read:user public_repo';
export const GITLAB_SCOPES = 'read_user read_api read_repository';

export async function signInWithProvider(provider: 'github' | 'gitlab', opts?: { next?: string; claimSubdomain?: string }) {
  const supabase = createSupabaseBrowserClient();
  const redirect = new URL(`${APP_URL}/auth/callback`);
  if (opts?.next) redirect.searchParams.set('next', opts.next);
  if (opts?.claimSubdomain) redirect.searchParams.set('claim', opts.claimSubdomain);

  return supabase.auth.signInWithOAuth({
    provider, // 'github' | 'gitlab'
    options: {
      redirectTo: redirect.toString(),
      scopes: provider === 'github' ? GITHUB_SCOPES : GITLAB_SCOPES,
      queryParams: provider === 'github' ? { access_type: 'offline', prompt: 'consent' } : undefined,
    },
  });
}

export async function signInWithGitHub(opts?: { next?: string; claimSubdomain?: string }) {
  return signInWithProvider('github', opts);
}

export async function signInWithGitLab(opts?: { next?: string; claimSubdomain?: string }) {
  return signInWithProvider('gitlab', opts);
}

export async function signOut() {
  const supabase = createSupabaseBrowserClient();
  await supabase.auth.signOut();
}
