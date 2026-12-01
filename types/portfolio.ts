// ============================================================================
// OUAGcodes — domain types
// ============================================================================

export type PlanTier = 'free' | 'pro';
export type ThemeId = 'minimal-dark' | 'terminal-hacker' | 'bento-grid' | 'editorial-light';
export type Provider = 'github' | 'gitlab' | 'manual';

// ---------------------------------------------------------------------------
// DB rows (mirror supabase/migrations/0001_init.sql)
// ---------------------------------------------------------------------------
export interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  headline: string | null;
  bio: string | null;
  location: string | null;
  avatar_url: string | null;
  plan_tier: PlanTier;
  stripe_customer_id: string | null;
  created_at: string;
  updated_at?: string;
}

export interface SocialLinks {
  github?: string;
  gitlab?: string;
  twitter?: string;
  x?: string;
  linkedin?: string;
  website?: string;
  email?: string;
  mastodon?: string;
  youtube?: string;
  discord?: string;
  [key: string]: string | undefined;
}

export interface WorkExperience {
  id: string;
  role: string;
  company: string;
  location?: string;
  start_date?: string; // YYYY-MM
  end_date?: string | null; // null => present
  current?: boolean;
  description?: string;
  highlights?: string[];
  url?: string;
}

export interface Portfolio {
  id: string;
  user_id: string;
  subdomain: string;
  custom_domain: string | null;
  custom_domain_verified: boolean;
  custom_domain_verification_token: string | null;
  theme_id: ThemeId;
  accent_color: string;
  is_published: boolean;
  social_links: SocialLinks;
  work_experience: WorkExperience[];
  skills: string[];
  provider: Provider | null;
  provider_username: string | null;
  synced_profile: Record<string, unknown>;
  sync_stats: SyncStats | Record<string, never>;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SyncedProject {
  id: string;
  portfolio_id: string;
  provider: Provider;
  repo_id: string;
  name: string;
  description: string | null;
  repo_url: string;
  live_demo_url: string | null;
  stars: number;
  forks: number;
  primary_language: string | null;
  topics: string[];
  is_featured: boolean;
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

// ---------------------------------------------------------------------------
// Sync engine — normalized provider data
// ---------------------------------------------------------------------------
export interface LanguageStat {
  name: string;
  color: string; // hex
  bytes: number;
  percentage: number; // 0..100
}

export interface ContributionDay {
  date: string; // YYYY-MM-DD
  count: number;
  color?: string;
  weekday?: number; // 0 = Sunday
}

export interface SyncStats {
  totalStars: number;
  totalForks: number;
  totalRepos: number;
  followers: number;
  following: number;
  totalContributions: number; // last 12 months
  totalCommits: number;
  totalPullRequests: number;
  totalIssues: number;
  languages: LanguageStat[];
  contributions: ContributionDay[]; // contribution heatmap
  generatedAt: string; // ISO
}

export interface NormalizedProject {
  provider: Provider;
  repoId: string;
  name: string;
  description: string | null;
  repoUrl: string;
  liveDemoUrl: string | null;
  stars: number;
  forks: number;
  primaryLanguage: string | null;
  primaryLanguageColor?: string;
  topics: string[];
  isPinned: boolean;
  isFeatured?: boolean;
  displayOrder?: number;
  pushedAt?: string;
}

export interface NormalizedSync {
  provider: Provider;
  profile: {
    username: string;
    fullName: string | null;
    bio: string | null;
    location: string | null;
    avatarUrl: string | null;
    websiteUrl: string | null;
    providerUrl: string | null;
  };
  stats: SyncStats;
  projects: NormalizedProject[];
}

// ---------------------------------------------------------------------------
// Renderer view-model
// ---------------------------------------------------------------------------
export interface PortfolioView {
  profile: Profile;
  portfolio: Portfolio;
  projects: SyncedProject[]; // featured first, then display_order
  stats: SyncStats;
  domain: string; // canonical host used for links
  canonicalUrl: string; // absolute
  cvUrl: string; // PDF export endpoint
  isPro: boolean;
}
