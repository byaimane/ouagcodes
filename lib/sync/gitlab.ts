import { GITLAB_BASE_URL } from '@/lib/env';
import type { ContributionDay, LanguageStat, NormalizedProject, NormalizedSync } from '@/types/portfolio';

// ============================================================================
// GitLab Data Fetcher & Normalizer (REST API v4)
// Mirrors the GitHub GraphQL normalizer into the shared NormalizedSync shape.
// ============================================================================

const DEFAULT_LANG_COLOR = '#6366f1';

// Common GitLab language colors (GitLab REST doesn't return colors).
const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5', Rust: '#dea584',
  Go: '#00ADD8', Java: '#b07219', 'C++': '#f34b7d', C: '#555555', 'C#': '#178600',
  Ruby: '#701516', PHP: '#4F5D95', Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB',
  Shell: '#89e051', HTML: '#e34c26', CSS: '#563d7c', SCSS: '#c6538c', Vue: '#41b883',
  Svelte: '#ff3e00', Elixir: '#6e4a7e', Haskell: '#5e5086', Lua: '#000080', Scala: '#c22d40',
};

interface GLUser {
  id: number;
  username: string;
  name: string | null;
  bio: string | null;
  location: string | null;
  avatar_url: string | null;
  web_url: string | null;
  website_url: string | null;
  followers?: number;
  following?: number;
}

interface GLProject {
  id: number;
  name: string;
  path_with_namespace: string;
  description: string | null;
  web_url: string;
  star_count: number;
  forks_count: number;
  topics?: string[];
  tag_list?: string[];
  last_activity_at?: string;
  statistics?: { repository_size?: number };
}

export class GitLabSyncError extends Error {
  constructor(message: string, readonly status?: number, readonly cause?: unknown) {
    super(message);
    this.name = 'GitLabSyncError';
  }
}

async function glFetch<T>(path: string, token: string, query?: Record<string, string | number | boolean>): Promise<T> {
  const url = new URL(`${GITLAB_BASE_URL}${path}`);
  if (query) for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': 'OUAGcodes-Portfolio-Sync' },
      cache: 'no-store',
    });
  } catch (err) {
    throw new GitLabSyncError('Network error contacting GitLab API', undefined, err);
  }
  if (res.status === 429) throw new GitLabSyncError('GitLab rate limit exceeded. Try again later.', 429);
  if (res.status === 401) throw new GitLabSyncError('GitLab authorization failed (401). Reconnect GitLab.', 401);
  if (!res.ok) throw new GitLabSyncError(`GitLab API HTTP ${res.status}`, res.status);
  return (await res.json()) as T;
}

export async function fetchGitLabPortfolio(token: string): Promise<NormalizedSync> {
  const user = await glFetch<GLUser>('/user', token);

  const projects = await glFetch<GLProject[]>('/projects', token, {
    membership: true,
    owned: true,
    visibility: 'public',
    simple: false,
    order_by: 'star_count',
    sort: 'desc',
    per_page: 100,
    statistics: true,
  }).catch(() => [] as GLProject[]);

  // ---- per-project languages -> aggregated, repo-size weighted breakdown ---
  const langWeight = new Map<string, number>();
  const langBytes = new Map<string, number>();
  const perProjectLang = new Map<number, string | null>();
  await Promise.all(
    projects.map(async (p) => {
      try {
        const langs = await glFetch<Record<string, number>>(`/projects/${p.id}/languages`, token);
        const weight = Math.max(1, p.statistics?.repository_size ?? 1);
        for (const [name, percent] of Object.entries(langs)) {
          langWeight.set(name, (langWeight.get(name) ?? 0) + (percent / 100) * weight);
          langBytes.set(name, (langBytes.get(name) ?? 0) + Math.round((percent / 100) * weight));
        }
        perProjectLang.set(p.id, dominantLanguageFrom(langs));
      } catch {
        perProjectLang.set(p.id, null); // repo without accessible languages
      }
    }),
  );

  const totalWeight = [...langWeight.values()].reduce((s, v) => s + v, 0) || 1;
  const languages: LanguageStat[] = [...langWeight.entries()]
    .map(([name, weight]) => ({
      name,
      color: LANG_COLORS[name] ?? DEFAULT_LANG_COLOR,
      bytes: langBytes.get(name) ?? Math.round(weight),
      percentage: Math.round((weight / totalWeight) * 1000) / 10,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  // ---- projects -----------------------------------------------------------
  const normalized: NormalizedProject[] = projects
    .map((p) => ({
      provider: 'gitlab' as const,
      repoId: String(p.id),
      name: p.name,
      description: p.description ?? null,
      repoUrl: p.web_url,
      liveDemoUrl: null,
      stars: p.star_count ?? 0,
      forks: p.forks_count ?? 0,
      primaryLanguage: perProjectLang.get(p.id) ?? null,
      topics: p.topics ?? p.tag_list ?? [],
      isPinned: false,
      pushedAt: p.last_activity_at,
    }))
    .sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name))
    .map((p, i) => ({ ...p, isFeatured: i < 6, displayOrder: i }));

  const totalStars = normalized.reduce((s, p) => s + p.stars, 0);
  const totalForks = normalized.reduce((s, p) => s + p.forks, 0);

  // ---- contribution heatmap (best-effort; GitLab exposes calendar events) --
  const contributions = await fetchGitLabContributions(token, user.id);

  return {
    provider: 'gitlab',
    profile: {
      username: user.username,
      fullName: user.name ?? null,
      bio: user.bio ?? null,
      location: user.location ?? null,
      avatarUrl: user.avatar_url ?? null,
      websiteUrl: user.website_url ?? null,
      providerUrl: user.web_url ?? null,
    },
    stats: {
      totalStars,
      totalForks,
      totalRepos: normalized.length,
      followers: user.followers ?? 0,
      following: user.following ?? 0,
      totalContributions: contributions.reduce((s, c) => s + c.count, 0),
      totalCommits: 0, // GitLab REST doesn't expose a single commit total; honest 0.
      totalPullRequests: 0,
      totalIssues: 0,
      languages,
      contributions,
      generatedAt: new Date().toISOString(),
    },
    projects: normalized,
  };
}

/** The language with the highest share in a project. */
function dominantLanguageFrom(langs: Record<string, number>): string | null {
  const entries = Object.entries(langs);
  if (entries.length === 0) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

async function fetchGitLabContributions(token: string, userId: number): Promise<ContributionDay[]> {
  try {
    const after = new Date();
    after.setFullYear(after.getFullYear() - 1);
    const events = await glFetch<Array<{ created_at: string }>>(`/users/${userId}/calendar_events`, token, {
      after: after.toISOString().slice(0, 10),
      before: new Date().toISOString().slice(0, 10),
      per_page: 100,
    });
    const buckets = new Map<string, number>();
    for (const e of events ?? []) {
      const day = e.created_at?.slice(0, 10);
      if (!day) continue;
      buckets.set(day, (buckets.get(day) ?? 0) + 1);
    }
    return [...buckets.entries()]
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return []; // honest empty heatmap when endpoint unavailable
  }
}
