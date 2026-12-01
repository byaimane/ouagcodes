import { createSupabaseAdminClient } from './supabase/admin';
import { createSupabaseServerClient } from './supabase/server';
import { cacheGetJson, cacheSetJson } from './cache';
import { ROOT_DOMAIN } from './env';
import type {
  Portfolio,
  PortfolioView,
  Profile,
  SyncedProject,
  SyncStats,
} from '@/types/portfolio';

// ============================================================================
// Public portfolio loading for /site/[domain]
// Redis read-through + Next.js ISR. Resolves subdomain OR verified custom domain.
// ============================================================================

const VIEW_CACHE_TTL = 300; // 5 min; ISR revalidate handles the rest

function deriveStats(projects: SyncedProject[]): SyncStats {
  const totalStars = projects.reduce((s, p) => s + (p.stars ?? 0), 0);
  const totalForks = projects.reduce((s, p) => s + (p.forks ?? 0), 0);
  const bytes = new Map<string, number>();
  for (const p of projects) {
    if (!p.primary_language) continue;
    bytes.set(p.primary_language, (bytes.get(p.primary_language) ?? 0) + 1);
  }
  const total = [...bytes.values()].reduce((s, v) => s + v, 0) || 1;
  return {
    totalStars,
    totalForks,
    totalRepos: projects.length,
    followers: 0,
    following: 0,
    totalContributions: 0,
    totalCommits: 0,
    totalPullRequests: 0,
    totalIssues: 0,
    languages: [...bytes.entries()]
      .map(([name, count]) => ({ name, color: '#6366f1', bytes: count, percentage: Math.round((count / total) * 1000) / 10 }))
      .sort((a, b) => b.bytes - a.bytes),
    contributions: [],
    generatedAt: new Date().toISOString(),
  };
}

/** canonical host/path for a portfolio (path-based: ouag.codes/<name>). */
export function canonicalDomainFor(portfolio: Portfolio): string {
  if (portfolio.custom_domain && portfolio.custom_domain_verified) return portfolio.custom_domain;
  return `${ROOT_DOMAIN}/${portfolio.subdomain}`;
}

export async function getPortfolioView(domain: string): Promise<PortfolioView | null> {
  const key = `ouag:view:${domain.toLowerCase()}`;
  const cached = await cacheGetJson<PortfolioView>(key);
  if (cached) return cached;

  const view = await loadPortfolioView(domain);
  if (view) await cacheSetJson(key, view, VIEW_CACHE_TTL);
  return view;
}

async function loadPortfolioView(domain: string): Promise<PortfolioView | null> {
  const clean = domain.toLowerCase().replace(/\.$/, '').split(':')[0];
  // Service role for reliable reads; fall back to RLS anon client.
  const supabase = createSupabaseAdminClient() ?? (await createSupabaseServerClient());

  // match subdomain first, then verified custom domain
  let query = supabase
    .from('portfolios')
    .select('*')
    .eq('is_published', true)
    .or(`subdomain.eq.${clean},and(custom_domain.eq.${clean},custom_domain_verified.eq.true)`)
    .limit(1);

  const { data: portfolio, error } = await query.maybeSingle();
  if (error || !portfolio) return null;

  const p = portfolio as Portfolio;

  const [{ data: profile }, { data: projects }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', p.user_id).maybeSingle(),
    supabase
      .from('synced_projects')
      .select('*')
      .eq('portfolio_id', p.id)
      .order('is_featured', { ascending: false })
      .order('display_order', { ascending: true }),
  ]);

  if (!profile) return null;

  const proj = (projects ?? []) as SyncedProject[];
  const stats =
    p.sync_stats && typeof p.sync_stats === 'object' && 'totalStars' in (p.sync_stats as object)
      ? (p.sync_stats as SyncStats)
      : deriveStats(proj);

  const host = canonicalDomainFor(p);
  const canonicalUrl = `https://${host}`;
  const isPro = (profile as Profile).plan_tier === 'pro';

  return {
    profile: profile as Profile,
    portfolio: p,
    projects: proj,
    stats,
    domain: host,
    canonicalUrl,
    cvUrl: `/api/resume/${encodeURIComponent(p.subdomain)}/pdf`,
    isPro,
  };
}

/** Invalidate cached view (called after edits/sync). */
export async function invalidatePortfolioCache(domain: string, subdomain?: string): Promise<void> {
  const { cacheDelete } = await import('./cache');
  await Promise.all(
    [domain, subdomain].filter(Boolean).map((d) => cacheDelete(`ouag:view:${(d as string).toLowerCase()}`)),
  );
}
