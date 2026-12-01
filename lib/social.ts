// ============================================================================
// Social helpers — follows, likes, counts, audit logging
// ============================================================================

import { createSupabaseAdminClient } from './supabase/admin';
import { getServerUser } from './supabase/server';

export type LikeTarget = 'portfolio' | 'project';

/** Toggle follow on a user. Returns the new following state. */
export async function toggleFollow(followingId: string) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };
  if (user.id === followingId) return { error: 'Cannot follow yourself', status: 400 as const };

  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  const { data: existing } = await admin
    .from('follows')
    .select('id')
    .eq('follower_id', user.id)
    .eq('following_id', followingId)
    .maybeSingle();

  if (existing) {
    await admin.from('follows').delete().eq('id', (existing as { id: string }).id);
    return { following: false };
  }

  await admin.from('follows').insert({ follower_id: user.id, following_id: followingId });
  return { following: true };
}

/** Count followers + following for a user. */
export async function getFollowStats(userId: string) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { followers: 0, following: 0 };

  const [{ count: followers }, { count: following }] = await Promise.all([
    admin.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', userId),
    admin.from('follows').select('id', { count: 'exact', head: true }).eq('follower_id', userId),
  ]);
  return { followers: followers ?? 0, following: following ?? 0 };
}

/** Is the current user following target? */
export async function isFollowing(followingId: string) {
  const { user } = await getServerUser();
  if (!user) return false;
  const admin = createSupabaseAdminClient();
  if (!admin) return false;
  const { data } = await admin
    .from('follows')
    .select('id')
    .eq('follower_id', user.id)
    .eq('following_id', followingId)
    .maybeSingle();
  return Boolean(data);
}

/** Toggle like on a portfolio or project. Returns new liked state. */
export async function toggleLike(targetType: LikeTarget, targetId: string) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };

  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  const { data: existing } = await admin
    .from('likes')
    .select('id')
    .eq('user_id', user.id)
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .maybeSingle();

  if (existing) {
    await admin.from('likes').delete().eq('id', (existing as { id: string }).id);
    return { liked: false };
  }

  await admin.from('likes').insert({ user_id: user.id, target_type: targetType, target_id: targetId });
  return { liked: true };
}

/** Like counts + whether current user liked. */
export async function getLikeStats(targetType: LikeTarget, targetId: string) {
  const { user } = await getServerUser();
  const admin = createSupabaseAdminClient();
  if (!admin) return { count: 0, liked: false };

  const [{ count }, liked] = await Promise.all([
    admin.from('likes').select('id', { count: 'exact', head: true }).eq('target_type', targetType).eq('target_id', targetId),
    user
      ? admin
          .from('likes')
          .select('id')
          .eq('user_id', user.id)
          .eq('target_type', targetType)
          .eq('target_id', targetId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return { count: count ?? 0, liked: Boolean(liked?.data) };
}

/** Write an audit log entry (admin actions). */
export async function auditLog({
  action,
  targetType,
  targetId,
  meta,
  ip,
}: {
  action: string;
  targetType?: string;
  targetId?: string;
  meta?: Record<string, unknown>;
  ip?: string;
}) {
  const { user } = await getServerUser();
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  await admin.from('audit_log').insert({
    actor_id: user?.id ?? null,
    action,
    target_type: targetType ?? null,
    target_id: targetId ?? null,
    meta: meta ?? {},
    ip: ip ?? null,
  });
}
