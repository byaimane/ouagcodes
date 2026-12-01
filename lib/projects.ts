// ============================================================================
// Single project + comments (used by /[domain]/projects/[id])
// ============================================================================

import { createSupabaseAdminClient } from './supabase/admin';
import { getServerUser } from './supabase/server';
import type { SyncedProject } from '@/types/portfolio';

export interface ProjectWithPortfolio extends SyncedProject {
  portfolios: { id: string; subdomain: string; user_id: string; is_published: boolean };
}

export interface ProjectComment {
  id: string;
  project_id: string;
  author_id: string;
  body: string;
  created_at: string;
  author?: { username: string | null; full_name: string | null; avatar_url: string | null };
}

export async function getProject(projectId: string) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { project: null as ProjectWithPortfolio | null };

  const { data } = await admin
    .from('synced_projects')
    .select('*, portfolios(id, subdomain, user_id, is_published)')
    .eq('id', projectId)
    .maybeSingle();
  return { project: (data ?? null) as ProjectWithPortfolio | null };
}

export async function getProjectComments(projectId: string) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { comments: [] as ProjectComment[] };

  const { data } = await admin
    .from('project_comments')
    .select('*, profiles(username, full_name, avatar_url)')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });
  return { comments: (data ?? []) as ProjectComment[] };
}

export async function addProjectComment(projectId: string, body: string) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };
  if (!body.trim()) return { error: 'Comment cannot be empty', status: 400 as const };

  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  const { error } = await admin.from('project_comments').insert({
    project_id: projectId,
    author_id: user.id,
    body: body.trim(),
  });
  if (error) return { error: error.message, status: 400 as const };
  return { ok: true };
}
