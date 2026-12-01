import type { SupabaseClient } from '@supabase/supabase-js';
import { cacheGetJson, cacheSetJson } from '@/lib/cache';
import { decryptSecret } from '@/lib/crypto';
import { syncCacheTtlSeconds, GITLAB_BASE_URL } from '@/lib/env';
import type { NormalizedSync, Provider, SyncedProject } from '@/types/portfolio';
import { fetchGitHubPortfolio } from './github';
import { fetchGitLabPortfolio } from './gitlab';

export * from './github';
export * from './gitlab';

// ============================================================================
// Provider dispatch + 1h..6h caching (Upstash Redis + PostgreSQL write-through)
// ============================================================================

export interface SyncOptions {
  force?: boolean; // bypass cache read (still writes fresh cache)
  repoCount?: number;
  username?: string; // provider username override
}

export function providerCacheKey(provider: Provider, username: string): string {
  return `ouag:sync:${provider}:${username.toLowerCase()}`;
}

/**
 * Fetch + normalize + cache provider data. Reads cache first unless `force`.
 * Cache TTL clamped to 1h..6h. Source of truth ultimately persisted to Postgres.
 */
export async function syncProvider(
  provider: Provider,
  token: string,
  username: string | null,
  opts: SyncOptions = {},
): Promise<NormalizedSync> {
  const cacheUser = (opts.username ?? username ?? 'unknown').toLowerCase();
  const key = providerCacheKey(provider, cacheUser);

  if (!opts.force) {
    const hit = await cacheGetJson<NormalizedSync>(key);
    if (hit) return hit;
  }

  let fresh: NormalizedSync;
  if (provider === 'github') {
    fresh = await fetchGitHubPortfolio(token, opts.repoCount ?? 100);
  } else {
    fresh = await fetchGitLabPortfolio(token);
  }

  await cacheSetJson(key, fresh, syncCacheTtlSeconds());
  return fresh;
}

// ---------------------------------------------------------------------------
// Provider token resolution (encrypted per-user token, env fallback)
// ---------------------------------------------------------------------------
export async function resolveProviderToken(
  admin: SupabaseClient | null,
  userId: string,
  provider: Provider,
  sessionToken?: string | null,
): Promise<string | null> {
  // 1. per-user encrypted token
  if (admin) {
    try {
      const { data } = await admin
        .from('oauth_tokens')
        .select('access_token_encrypted')
        .eq('user_id', userId)
        .eq('provider', provider)
        .maybeSingle();
      const enc = (data as { access_token_encrypted?: string } | null)?.access_token_encrypted;
      if (enc) return decryptSecret(enc);
    } catch {
      /* fall through */
    }
  }
  // 2. token from the current session
  if (sessionToken) return sessionToken;
  // 3. server env fallback
  if (provider === 'github' && process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (provider === 'gitlab' && process.env.GITLAB_TOKEN) return process.env.GITLAB_TOKEN;
  return null;
}

// ---------------------------------------------------------------------------
// Persist normalized sync into PostgreSQL (portfolios + synced_projects)
// Preserves user curation (is_featured, display_order) across re-syncs.
// ---------------------------------------------------------------------------
export async function persistSync(
  admin: SupabaseClient,
  userId: string,
  portfolioId: string,
  data: NormalizedSync,
): Promise<void> {
  // 1. profile fields: fill blanks + always refresh avatar; never clobber user edits.
  const { data: profile } = await admin
    .from('profiles')
    .select('full_name,bio,location,avatar_url')
    .eq('id', userId)
    .maybeSingle();

  const profilePatch: Record<string, unknown> = {};
  if (data.profile.avatarUrl) profilePatch.avatar_url = data.profile.avatarUrl;
  if (profile && !profile.full_name && data.profile.fullName) profilePatch.full_name = data.profile.fullName;
  if (profile && !profile.bio && data.profile.bio) profilePatch.bio = data.profile.bio;
  if (profile && !profile.location && data.profile.location) profilePatch.location = data.profile.location;
  if (Object.keys(profilePatch).length) {
    await admin.from('profiles').update(profilePatch).eq('id', userId);
  }

  // 2. portfolio cache fields
  await admin
    .from('portfolios')
    .update({
      provider: data.provider,
      provider_username: data.profile.username,
      synced_profile: data.profile,
      sync_stats: data.stats,
      last_synced_at: new Date().toISOString(),
    })
    .eq('id', portfolioId);

  // 3. synced_projects upsert preserving user curation
  const { data: existing } = await admin
    .from('synced_projects')
    .select('repo_id,provider,is_featured,display_order')
    .eq('portfolio_id', portfolioId);

  const prev = new Map<string, { is_featured: boolean; display_order: number }>();
  for (const row of (existing ?? []) as Array<{ repo_id: string; provider: string; is_featured: boolean; display_order: number }>) {
    prev.set(`${row.provider}:${row.repo_id}`, { is_featured: row.is_featured, display_order: row.display_order });
  }

  const seen = new Set<string>();
  const rows = data.projects.map((p, i) => {
    const key = `${p.provider}:${p.repoId}`;
    seen.add(key);
    const prior = prev.get(key);
    return {
      portfolio_id: portfolioId,
      provider: p.provider,
      repo_id: p.repoId,
      name: p.name,
      description: p.description,
      repo_url: p.repoUrl,
      live_demo_url: p.liveDemoUrl,
      stars: p.stars,
      forks: p.forks,
      primary_language: p.primaryLanguage,
      topics: p.topics,
      is_featured: prior?.is_featured ?? p.isFeatured ?? p.isPinned ?? false,
      display_order: prior?.display_order ?? p.displayOrder ?? i,
    };
  });

  if (rows.length) {
    await admin.from('synced_projects').upsert(rows, { onConflict: 'portfolio_id,provider,repo_id' });
  }

  // remove repos that disappeared from the provider (only ones not featured)
  const stale = [...prev.keys()].filter((k) => !seen.has(k));
  if (stale.length) {
    for (const key of stale) {
      const [provider, repoId] = key.split(':', 2);
      await admin
        .from('synced_projects')
        .delete()
        .eq('portfolio_id', portfolioId)
        .eq('provider', provider)
        .eq('repo_id', repoId)
        .eq('is_featured', false);
    }
  }

  // invalidate cached render
  await cacheSetJson(providerCacheKey(data.provider, data.profile.username), data, syncCacheTtlSeconds());
}

export const GITLAB_API_BASE = GITLAB_BASE_URL;
export type { SyncedProject };
