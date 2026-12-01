import { GITLAB_BASE_URL } from './env';

// ============================================================================
// Add a repo by git link -> import everything we can about it.
//   GitHub (public repos; optional GITHUB_TOKEN server env for rate limits)
//   GitLab.com + self-hosted GitLab (public projects; optional GITLAB_TOKEN)
// ============================================================================

export type GitProviderName = 'github' | 'gitlab';

export interface ImportedRepo {
  provider: GitProviderName;
  owner: string;
  repo: string;
  /** repo name */
  name: string;
  full_name: string;
  description: string | null;
  /** canonical web URL of the repo */
  repo_url: string;
  /** project website / homepage -> live demo */
  live_demo_url: string | null;
  /** clone URL (https) */
  clone_url: string | null;
  stars: number;
  forks: number;
  watchers: number;
  open_issues: number;
  primary_language: string | null;
  /** all languages (name -> bytes) */
  languages: Record<string, number>;
  topics: string[];
  license: string | null;
  default_branch: string | null;
  is_fork: boolean;
  is_archived: boolean;
  avatar_url: string | null;
  created_at: string | null;
  updated_at: string | null;
  pushed_at: string | null;
  /** provider-specific repo id */
  provider_repo_id: string | null;
  /** full raw provider payload for "all info" */
  raw: unknown;
}

export class GitImportError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'GitImportError';
  }
}

interface ParsedGitLink {
  provider: GitProviderName;
  host: string;
  owner: string;
  repo: string;
  /** GitLab API base incl. /api/v4 */
  apiBase: string;
}

/** Parse a git link: https://host/owner[/sub]/repo(.git), owner/repo shorthand. */
export function parseGitLink(input: string): ParsedGitLink {
  const raw = input.trim();
  if (!raw) throw new GitImportError('Empty git link.');

  // shorthand owner/repo (GitHub)
  if (/^[\w.-]+\/[\w.-]+$/.test(raw) && !raw.includes('://')) {
    const [owner, repo] = raw.split('/');
    return { provider: 'github', host: 'github.com', owner, repo: stripGitSuffix(repo), apiBase: 'https://api.github.com' };
  }

  let u: URL;
  try {
    u = new URL(raw.includes('://') ? raw : `https://${raw}`);
  } catch {
    throw new GitImportError(`Invalid URL: ${raw}`);
  }

  const host = u.hostname.toLowerCase();
  const segments = u.pathname.split('/').filter(Boolean);
  if (segments.length < 2) throw new GitImportError('Link must include owner and repo, e.g. https://github.com/owner/repo');

  const gitlabBaseHost = (() => {
    try {
      return new URL(GITLAB_BASE_URL).hostname.toLowerCase();
    } catch {
      return 'gitlab.com';
    }
  })();

  // GitHub: https://github.com/<owner>/<repo>[/tree/...|/blob/...|/issues|...] — repo = first two segments.
  if (host === 'github.com' || host.endsWith('.github.com')) {
    const owner = segments[0];
    const repo = stripGitSuffix(segments[1] ?? '');
    if (!owner || !repo) throw new GitImportError('GitHub link must include owner and repo.');
    return { provider: 'github', host, owner, repo, apiBase: 'https://api.github.com' };
  }

  // GitLab (+ self-hosted): nested groups; "/-/" separates repo path from sub-pages.
  let glSegments = segments;
  const dashIdx = glSegments.indexOf('-');
  if (dashIdx >= 0) glSegments = glSegments.slice(0, dashIdx);
  if (glSegments.length < 2) throw new GitImportError('Link must include owner and repo.');
  const repo = stripGitSuffix(glSegments[glSegments.length - 1]);
  const owner = glSegments.slice(0, -1).join('/');

  const isGitlab = host === 'gitlab.com' || host.endsWith('.gitlab.com') || host === gitlabBaseHost;
  if (isGitlab) {
    const origin = `${u.protocol}//${u.host}`;
    const apiBase = host === gitlabBaseHost ? GITLAB_BASE_URL.replace(/\/$/, '') : `${origin}/api/v4`;
    return { provider: 'gitlab', host, owner, repo, apiBase };
  }

  // Unknown host: assume a GitLab-style instance.
  return { provider: 'gitlab', host, owner, repo, apiBase: `${u.protocol}//${u.host}/api/v4` };
}

function stripGitSuffix(s: string): string {
  return s.replace(/\.git$/i, '').replace(/\/+$/, '');
}

async function fetchJson(url: string, headers: Record<string, string>): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers, cache: 'no-store' });
  } catch (err) {
    throw new GitImportError(`Network error contacting provider: ${(err as Error).message}`);
  }
  if (res.status === 404) throw new GitImportError('Repo not found (or it is private).', 404);
  if (res.status === 401) throw new GitImportError('Provider rejected authorization (401).', 401);
  if (res.status === 403 || res.status === 429) {
    throw new GitImportError('Provider rate limit hit. Try again in a bit.', res.status);
  }
  if (!res.ok) throw new GitImportError(`Provider API HTTP ${res.status}`, res.status);
  return res.json();
}

// ---- GitHub ----------------------------------------------------------------

interface GHRepoApi {
  id?: number;
  node_id?: string;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  clone_url: string | null;
  stargazers_count: number;
  forks_count: number;
  watchers_count?: number;
  open_issues_count?: number;
  language: string | null;
  topics?: string[];
  license?: { spdx_id?: string | null; name?: string | null } | null;
  default_branch?: string | null;
  fork?: boolean;
  archived?: boolean;
  owner?: { login?: string; avatar_url?: string | null };
  created_at?: string | null;
  updated_at?: string | null;
  pushed_at?: string | null;
}

async function importGitHub(p: ParsedGitLink): Promise<ImportedRepo> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'User-Agent': 'OUAGcodes-Repo-Import' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const base = `https://api.github.com/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}`;
  const repo = (await fetchJson(base, headers)) as GHRepoApi;

  let languages: Record<string, number> = {};
  try {
    languages = (await fetchJson(`${base}/languages`, headers)) as Record<string, number>;
  } catch {
    /* best-effort */
  }

  return {
    provider: 'github',
    owner: repo.owner?.login ?? p.owner,
    repo: repo.name,
    name: repo.name,
    full_name: repo.full_name,
    description: repo.description ?? null,
    repo_url: repo.html_url,
    live_demo_url: normalizeHomepage(repo.homepage),
    clone_url: repo.clone_url ?? null,
    stars: repo.stargazers_count ?? 0,
    forks: repo.forks_count ?? 0,
    watchers: repo.watchers_count ?? 0,
    open_issues: repo.open_issues_count ?? 0,
    primary_language: repo.language ?? dominantLanguage(languages),
    languages,
    topics: repo.topics ?? [],
    license: repo.license?.spdx_id ?? repo.license?.name ?? null,
    default_branch: repo.default_branch ?? null,
    is_fork: Boolean(repo.fork),
    is_archived: Boolean(repo.archived),
    avatar_url: repo.owner?.avatar_url ?? null,
    created_at: repo.created_at ?? null,
    updated_at: repo.updated_at ?? null,
    pushed_at: repo.pushed_at ?? null,
    provider_repo_id: repo.id != null ? String(repo.id) : repo.node_id ?? null,
    raw: repo,
  };
}

// ---- GitLab ----------------------------------------------------------------

interface GLProjectApi {
  id: number;
  name: string;
  path?: string;
  path_with_namespace: string;
  description: string | null;
  web_url: string;
  readme_url?: string | null;
  http_url_to_repo?: string | null;
  star_count?: number;
  forks_count?: number;
  open_issues_count?: number;
  topics?: string[];
  tag_list?: string[];
  license?: { nickname?: string | null; name?: string | null } | null;
  default_branch?: string | null;
  forked_from_project?: unknown;
  archived?: boolean;
  avatar_url?: string | null;
  namespace?: { avatar_url?: string | null; name?: string | null; path?: string | null };
  created_at?: string | null;
  last_activity_at?: string | null;
  // some self-hosted / newer instances include homepage
  homepage?: string | null;
  homepage_url?: string | null;
}

async function importGitLab(p: ParsedGitLink): Promise<ImportedRepo> {
  const headers: Record<string, string> = { Accept: 'application/json', 'User-Agent': 'OUAGcodes-Repo-Import' };
  if (process.env.GITLAB_TOKEN) headers['PRIVATE-TOKEN'] = process.env.GITLAB_TOKEN;

  const projectPath = encodeURIComponent(`${p.owner}/${p.repo}`);
  const project = (await fetchJson(`${p.apiBase}/projects/${projectPath}`, headers)) as GLProjectApi;

  let languages: Record<string, number> = {};
  try {
    languages = (await fetchJson(`${p.apiBase}/projects/${project.id}/languages`, headers)) as Record<string, number>;
  } catch {
    /* best-effort */
  }

  const homepage = project.homepage ?? project.homepage_url ?? null;

  return {
    provider: 'gitlab',
    owner: project.namespace?.path ?? p.owner,
    repo: project.name,
    name: project.name,
    full_name: project.path_with_namespace,
    description: project.description ?? null,
    repo_url: project.web_url,
    live_demo_url: normalizeHomepage(homepage),
    clone_url: project.http_url_to_repo ?? null,
    stars: project.star_count ?? 0,
    forks: project.forks_count ?? 0,
    watchers: project.star_count ?? 0,
    open_issues: project.open_issues_count ?? 0,
    primary_language: dominantLanguage(languages),
    languages,
    topics: project.topics ?? project.tag_list ?? [],
    license: project.license?.nickname ?? project.license?.name ?? null,
    default_branch: project.default_branch ?? null,
    is_fork: Boolean(project.forked_from_project),
    is_archived: Boolean(project.archived),
    avatar_url: project.avatar_url ?? project.namespace?.avatar_url ?? null,
    created_at: project.created_at ?? null,
    updated_at: project.last_activity_at ?? null,
    pushed_at: project.last_activity_at ?? null,
    provider_repo_id: String(project.id),
    raw: project,
  };
}

/** Fetch + normalize everything we can about a public repo. */
export async function importRepoFromGitLink(link: string): Promise<ImportedRepo> {
  const parsed = parseGitLink(link);
  return parsed.provider === 'github' ? importGitHub(parsed) : importGitLab(parsed);
}

// ---- helpers ---------------------------------------------------------------

function dominantLanguage(languages: Record<string, number>): string | null {
  const entries = Object.entries(languages);
  if (entries.length === 0) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

function normalizeHomepage(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
