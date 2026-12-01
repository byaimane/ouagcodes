import { createSupabaseAdminClient } from './supabase/admin';
import { createSupabaseServerClient } from './supabase/server';
import { ROOT_DOMAIN } from './env';
import type { Portfolio, SyncedProject, SyncStats } from '@/types/portfolio';

// ============================================================================
// Public directory data: every published portfolio + its top repos
// ============================================================================

export interface DirectoryProject {
  name: string;
  repo_url: string;
  stars: number;
  primary_language: string | null;
}

export interface DirectoryEntry {
  id: string;
  subdomain: string;
  name: string;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  accent: string;
  url: string;
  stars: number;
  forks: number;
  repoCount: number;
  languages: string[];
  skills: string[];
  projects: DirectoryProject[];
}

interface PortfolioRow extends Portfolio {
  profiles: {
    username: string;
    full_name: string | null;
    headline: string | null;
    bio: string | null;
    avatar_url: string | null;
  } | null;
}

export async function getDirectoryEntries(limit = 120): Promise<DirectoryEntry[]> {
  const supabase = createSupabaseAdminClient() ?? (await createSupabaseServerClient());

  const { data, error } = await supabase
    .from('portfolios')
    .select(
      'id,user_id,subdomain,custom_domain,custom_domain_verified,accent_color,sync_stats,skills,is_published,updated_at,' +
        'profiles(username,full_name,headline,bio,avatar_url)',
    )
    .eq('is_published', true)
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error || !data?.length) return [];

  const rows = data as unknown as PortfolioRow[];

  // featured/Starred repos across all listed portfolios (top by stars)
  const ids = rows.map((r) => r.id);
  const { data: projectRows } = await supabase
    .from('synced_projects')
    .select('portfolio_id,name,repo_url,stars,primary_language,is_featured,display_order')
    .in('portfolio_id', ids)
    .order('is_featured', { ascending: false })
    .order('stars', { ascending: false })
    .limit(300);

  const byPortfolio = new Map<string, SyncedProject[]>();
  for (const p of (projectRows ?? []) as unknown as SyncedProject[]) {
    const list = byPortfolio.get(p.portfolio_id) ?? [];
    list.push(p);
    byPortfolio.set(p.portfolio_id, list);
  }

  return rows.map((r) => {
    const stats = (r.sync_stats && typeof r.sync_stats === 'object' ? r.sync_stats : {}) as Partial<SyncStats>;
    const projects = byPortfolio.get(r.id) ?? [];
    const custom = r.custom_domain && r.custom_domain_verified;

    return {
      id: r.id,
      subdomain: r.subdomain,
      name: r.profiles?.full_name || r.profiles?.username || r.subdomain,
      avatarUrl: r.profiles?.avatar_url ?? null,
      headline: r.profiles?.headline ?? null,
      bio: r.profiles?.bio ?? null,
      accent: r.accent_color || '#6366f1',
      url: custom ? `https://${r.custom_domain}` : `/${r.subdomain}`,
      stars: stats.totalStars ?? projects.reduce((s, p) => s + p.stars, 0),
      forks: stats.totalForks ?? 0,
      repoCount: stats.totalRepos ?? projects.length,
      languages: (() => {
        const set = new Set((stats.languages ?? []).map((l) => l.name));
        for (const p of projects) if (p.primary_language) set.add(p.primary_language);
        return [...set].slice(0, 6);
      })(),
      skills: (r.skills ?? []).slice(0, 8),
      projects: projects.slice(0, 3).map((p) => ({
        name: p.name,
        repo_url: p.repo_url,
        stars: p.stars,
        primary_language: p.primary_language,
      })),
    };
  });
}

export { ROOT_DOMAIN };
