import type {
  ContributionDay,
  LanguageStat,
  NormalizedProject,
  NormalizedSync,
} from '@/types/portfolio';

// ============================================================================
// GitHub GraphQL Data Fetcher & Normalizer
//   - profile data
//   - pinned + top repositories (stars, forks, primary language, topics)
//   - aggregated language breakdown (by bytes)
//   - contribution heatmap (last 12 months)
// ============================================================================

const GITHUB_GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';
const USER_AGENT = 'OUAGcodes-Portfolio-Sync';

const REPO_FIELDS = /* GraphQL */ `
  fragment RepoFields on Repository {
    id
    databaseId
    name
    nameWithOwner
    description
    url
    homepageUrl
    stargazerCount
    forkCount
    isFork
    isArchived
    pushedAt
    primaryLanguage { name color }
    languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
      totalSize
      edges { size node { name color } }
    }
    repositoryTopics(first: 10) { nodes { topic { name } } }
  }
`;

const VIEWER_QUERY = /* GraphQL */ `
  ${REPO_FIELDS}
  query OuagViewer($repoCount: Int!) {
    viewer {
      login
      name
      bio
      location
      avatarUrl
      websiteUrl
      url
      followers { totalCount }
      following { totalCount }
      pinnedItems(first: 6, types: REPOSITORY) { nodes { ...RepoFields } }
      repositories(
        first: $repoCount
        ownerAffiliations: OWNER
        privacy: PUBLIC
        isFork: false
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        nodes { ...RepoFields }
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount color weekday } }
        }
      }
    }
  }
`;

// ---- Raw GitHub GraphQL shapes (partial) ----------------------------------
interface GHRepo {
  id: string;
  databaseId: number | null;
  name: string;
  nameWithOwner: string;
  description: string | null;
  url: string;
  homepageUrl: string | null;
  stargazerCount: number;
  forkCount: number;
  isFork: boolean;
  isArchived: boolean;
  pushedAt?: string;
  primaryLanguage: { name: string; color: string | null } | null;
  languages?: { totalSize: number; edges: Array<{ size: number; node: { name: string; color: string | null } }> };
  repositoryTopics?: { nodes: Array<{ topic: { name: string } }> };
}

interface GHViewer {
  login: string;
  name: string | null;
  bio: string | null;
  location: string | null;
  avatarUrl: string | null;
  websiteUrl: string | null;
  url: string;
  followers: { totalCount: number };
  following: { totalCount: number };
  pinnedItems: { nodes: GHRepo[] };
  repositories: { totalCount: number; nodes: GHRepo[] };
  contributionsCollection: {
    totalCommitContributions: number;
    totalPullRequestContributions: number;
    totalIssueContributions: number;
    totalRepositoryContributions: number;
    restrictedContributionsCount: number;
    contributionCalendar: {
      totalContributions: number;
      weeks: Array<{ contributionDays: Array<{ date: string; contributionCount: number; color: string; weekday: number }> }>;
    };
  };
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string; type?: string }>;
}

export class GitHubSyncError extends Error {
  constructor(message: string, readonly status?: number, readonly cause?: unknown) {
    super(message);
    this.name = 'GitHubSyncError';
  }
}

/** Low-level GraphQL POST with error handling + rate-limit awareness. */
export async function githubGraphQL<T>(token: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(GITHUB_GRAPHQL_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
        Accept: 'application/vnd.github+json',
      },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
    });
  } catch (err) {
    throw new GitHubSyncError('Network error contacting GitHub GraphQL API', undefined, err);
  }

  // Surface rate limiting clearly; caller should back off (cache is the primary defense).
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const reset = res.headers.get('x-ratelimit-reset');
    throw new GitHubSyncError(
      `GitHub rate limit exceeded (remaining=${remaining ?? '?'}, reset=${reset ?? '?'}). Try again later.`,
      res.status,
    );
  }
  if (res.status === 401) throw new GitHubSyncError('GitHub authorization failed (401). Reconnect GitHub.', 401);
  if (!res.ok) throw new GitHubSyncError(`GitHub GraphQL HTTP ${res.status}`, res.status);

  const json = (await res.json()) as GraphQLResponse<T>;
  if (json.errors?.length) {
    throw new GitHubSyncError(`GitHub GraphQL error: ${json.errors.map((e) => e.message).join('; ')}`, res.status, json.errors);
  }
  if (!json.data) throw new GitHubSyncError('GitHub GraphQL returned no data', res.status);
  return json.data;
}

/** Fetch raw viewer data. */
export async function fetchGitHubViewer(token: string, repoCount = 100): Promise<GHViewer> {
  const data = await githubGraphQL<{ viewer: GHViewer }>(token, VIEWER_QUERY, { repoCount });
  if (!data.viewer) throw new GitHubSyncError('GitHub viewer not found', 404);
  return data.viewer;
}

const DEFAULT_LANG_COLOR = '#6366f1';

/** Normalize raw GitHub viewer -> provider-agnostic NormalizedSync. */
export function normalizeGitHub(viewer: GHViewer): NormalizedSync {
  const pinned = viewer.pinnedItems?.nodes ?? [];
  const repos = viewer.repositories?.nodes ?? [];
  const pinnedIds = new Set(pinned.map((r) => r.id));

  const byId = new Map<string, GHRepo>();
  for (const r of [...pinned, ...repos]) {
    if (r.isArchived) continue; // exclude archived from portfolio surfaces
    byId.set(r.id, r);
  }
  const allRepos = [...byId.values()];

  // ---- aggregate language breakdown (bytes) across all owned public repos ---
  const langBytes = new Map<string, { bytes: number; color: string }>();
  for (const repo of allRepos) {
    const edges = repo.languages?.edges ?? [];
    if (edges.length > 0) {
      for (const e of edges) {
        const name = e.node.name;
        const prev = langBytes.get(name) ?? { bytes: 0, color: e.node.color ?? DEFAULT_LANG_COLOR };
        prev.bytes += e.size;
        if (!prev.color && e.node.color) prev.color = e.node.color;
        langBytes.set(name, prev);
      }
    } else if (repo.primaryLanguage) {
      const name = repo.primaryLanguage.name;
      const prev = langBytes.get(name) ?? { bytes: 0, color: repo.primaryLanguage.color ?? DEFAULT_LANG_COLOR };
      prev.bytes += 1; // count repo if no size data
      langBytes.set(name, prev);
    }
  }
  const totalLangBytes = [...langBytes.values()].reduce((s, v) => s + v.bytes, 0) || 1;
  const languages: LanguageStat[] = [...langBytes.entries()]
    .map(([name, v]) => ({
      name,
      color: v.color || DEFAULT_LANG_COLOR,
      bytes: v.bytes,
      percentage: Math.round((v.bytes / totalLangBytes) * 1000) / 10,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  // ---- projects -----------------------------------------------------------
  const totalStars = allRepos.reduce((s, r) => s + (r.stargazerCount ?? 0), 0);
  const totalForks = allRepos.reduce((s, r) => s + (r.forkCount ?? 0), 0);

  const projects: NormalizedProject[] = allRepos
    .map((r) => ({
      provider: 'github' as const,
      repoId: String(r.databaseId ?? r.id),
      name: r.name,
      description: r.description ?? null,
      repoUrl: r.url,
      liveDemoUrl: normalizeHomepage(r.homepageUrl),
      stars: r.stargazerCount ?? 0,
      forks: r.forkCount ?? 0,
      primaryLanguage: r.primaryLanguage?.name ?? null,
      primaryLanguageColor: r.primaryLanguage?.color ?? undefined,
      topics: (r.repositoryTopics?.nodes ?? []).map((t) => t.topic.name),
      isPinned: pinnedIds.has(r.id),
      pushedAt: r.pushedAt,
    }))
    // pinned first, then by stars
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.stars - a.stars || a.name.localeCompare(b.name))
    .map((p, i) => ({ ...p, isFeatured: p.isPinned, displayOrder: i }));

  // ---- contribution heatmap ----------------------------------------------
  const cal = viewer.contributionsCollection?.contributionCalendar;
  const contributions: ContributionDay[] = (cal?.weeks ?? [])
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount, color: d.color, weekday: d.weekday }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const cc = viewer.contributionsCollection;
  const totalContributions =
    cal?.totalContributions ??
    (cc ? cc.totalCommitContributions + cc.totalPullRequestContributions + cc.totalIssueContributions : 0);

  return {
    provider: 'github',
    profile: {
      username: viewer.login,
      fullName: viewer.name ?? null,
      bio: viewer.bio ?? null,
      location: viewer.location ?? null,
      avatarUrl: viewer.avatarUrl ?? null,
      websiteUrl: normalizeHomepage(viewer.websiteUrl),
      providerUrl: viewer.url ?? null,
    },
    stats: {
      totalStars,
      totalForks,
      totalRepos: viewer.repositories?.totalCount ?? allRepos.length,
      followers: viewer.followers?.totalCount ?? 0,
      following: viewer.following?.totalCount ?? 0,
      totalContributions,
      totalCommits: cc?.totalCommitContributions ?? 0,
      totalPullRequests: cc?.totalPullRequestContributions ?? 0,
      totalIssues: cc?.totalIssueContributions ?? 0,
      languages,
      contributions,
      generatedAt: new Date().toISOString(),
    },
    projects,
  };
}

/** Full cached GitHub sync: fetch + normalize. Caching applied in lib/sync/index. */
export async function fetchGitHubPortfolio(token: string, repoCount = 100): Promise<NormalizedSync> {
  const viewer = await fetchGitHubViewer(token, repoCount);
  return normalizeGitHub(viewer);
}

function normalizeHomepage(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
