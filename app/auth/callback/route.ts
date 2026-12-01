import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { encryptSecret } from '@/lib/crypto';
import { isValidSubdomain, slugify } from '@/lib/domains';
import { APP_URL } from '@/lib/env';
import type { Provider } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * OAuth callback. Exchanges the code, persists the provider access token
 * (encrypted) for the sync engine, honors a claimed subdomain, redirects.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  const next = safeRelative(searchParams.get('next') ?? '/dashboard');
  const claim = searchParams.get('claim');

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.session) {
      const session = data.session;
      const user = session.user;
      const provider = ((user.app_metadata?.provider as Provider | undefined) ??
        (session.provider_token ? 'github' : null)) as Provider | null;

      const admin = createSupabaseAdminClient();

      // persist encrypted provider token for later syncs
      if (admin && provider && session.provider_token) {
        const providerUsername =
          (user.user_metadata?.user_name as string | undefined) ??
          (user.user_metadata?.preferred_username as string | undefined) ??
          (user.user_metadata?.nickname as string | undefined) ??
          (user.user_metadata?.username as string | undefined) ??
          null;

        await admin.from('oauth_tokens').upsert(
          {
            user_id: user.id,
            provider,
            access_token_encrypted: encryptSecret(session.provider_token),
            refresh_token_encrypted: session.provider_refresh_token ? encryptSecret(session.provider_refresh_token) : null,
            provider_username: providerUsername,
            scope: provider === 'github' ? 'read:user public_repo' : 'read_user read_api read_repository',
          },
          { onConflict: 'user_id,provider' },
        );

        // ensure portfolio knows provider + handle
        await admin
          .from('portfolios')
          .update({ provider, provider_username: providerUsername })
          .eq('user_id', user.id)
          .is('provider_username', null);

        await admin.from('portfolios').update({ provider }).eq('user_id', user.id);
      }

      // honor a claimed subdomain from the landing page
      if (claim && admin) {
        await claimSubdomain(admin, user.id, claim);
      }
    }
  }

  return NextResponse.redirect(new URL(next, APP_URL));
}

async function claimSubdomain(admin: SupabaseClient, userId: string, claim: string): Promise<void> {
  const slug = slugify(claim);
  if (!isValidSubdomain(slug)) return;

  // don't collide with existing profile.username or portfolios.subdomain
  const [{ data: profileHit }, { data: portfolioHit }] = await Promise.all([
    admin.from('profiles').select('id').eq('username', slug).neq('id', userId).limit(1).maybeSingle(),
    admin.from('portfolios').select('id').eq('subdomain', slug).neq('user_id', userId).limit(1).maybeSingle(),
  ]);
  if (profileHit || portfolioHit) return;

  // current profile username + portfolio subdomain
  const { data: profile } = await admin.from('profiles').select('username').eq('id', userId).maybeSingle();
  if (profile && profile.username !== slug) {
    await admin.from('profiles').update({ username: slug }).eq('id', userId);
  }
  await admin.from('portfolios').update({ subdomain: slug }).eq('user_id', userId);
}

function safeRelative(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return '/dashboard';
  return path;
}
