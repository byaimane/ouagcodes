import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getServerUser } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { rateLimit } from '@/lib/rate-limit';
import { cacheDelete } from '@/lib/cache';
import {
  persistSync,
  providerCacheKey,
  resolveProviderToken,
  syncProvider,
} from '@/lib/sync';
import { canonicalDomainFor } from '@/lib/portfolio';
import type { Portfolio, Provider } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface SyncBody {
  provider?: Provider;
  force?: boolean;
}

async function handle(request: NextRequest) {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: SyncBody = {};
  if (request.method === 'POST') {
    try {
      body = (await request.json()) as SyncBody;
    } catch {
      body = {};
    }
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Supabase service role not configured' }, { status: 503 });

  // load own portfolio
  const { data: portfolio, error: pErr } = await supabase
    .from('portfolios')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (pErr || !portfolio) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
  const p = portfolio as Portfolio;

  const { data: profile } = await supabase.from('profiles').select('plan_tier').eq('id', user.id).maybeSingle();
  const isPro = profile?.plan_tier === 'pro';

  // rate limit syncs (protects GitHub/GitLab upstreams)
  const rl = await rateLimit(`sync:${user.id}`, isPro ? 30 : 5, 3600);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Sync rate limit exceeded. Try again later.', resetUnixMs: rl.resetUnixMs },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetUnixMs - Date.now()) / 1000)) } },
    );
  }

  const provider: Provider =
    body.provider ??
    p.provider ??
    ((user.app_metadata?.provider as Provider | undefined) === 'gitlab' ? 'gitlab' : 'github');

  // current session provider token (Supabase exposes it on fresh login)
  const { data: sessionData } = await supabase.auth.getSession();
  const sessionToken = sessionData.session?.provider_token ?? null;

  const token = await resolveProviderToken(admin, user.id, provider, sessionToken);
  if (!token) {
    return NextResponse.json(
      { error: `No ${provider} access token. Reconnect ${provider} with read:user + public_repo scopes.` },
      { status: 422 },
    );
  }

  const username =
    p.provider_username ??
    (provider === 'github'
      ? (user.user_metadata?.user_name as string | undefined) ?? (user.user_metadata?.preferred_username as string | undefined)
      : (user.user_metadata?.nickname as string | undefined) ?? (user.user_metadata?.username as string | undefined)) ??
    null;

  try {
    const normalized = await syncProvider(provider, token, username, { force: body.force ?? true, username: username ?? undefined });

    await persistSync(admin, user.id, p.id, normalized);

    // invalidate caches
    await Promise.all([
      cacheDelete(`ouag:view:${p.subdomain}`),
      cacheDelete(providerCacheKey(provider, normalized.profile.username)),
      p.custom_domain ? cacheDelete(`ouag:view:${p.custom_domain}`) : Promise.resolve(),
    ]);

    const domain = canonicalDomainFor(p);
    revalidatePath(`/site/${p.subdomain}`);
    revalidatePath(`/site/${domain}`);

    const { count } = await admin
      .from('synced_projects')
      .select('*', { count: 'exact', head: true })
      .eq('portfolio_id', p.id);

    return NextResponse.json({
      ok: true,
      provider,
      syncedProjects: count ?? normalized.projects.length,
      stats: normalized.stats,
      lastSyncedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sync failed';
    // surface upstream rate-limit clearly; cached data (if any) remains usable
    const status = /rate limit/i.test(message) ? 429 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: NextRequest) {
  return handle(request);
}
export async function GET(request: NextRequest) {
  return handle(request);
}
