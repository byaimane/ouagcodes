import { NextResponse, type NextRequest } from 'next/server';
import { toggleFollow, getFollowStats } from '@/lib/social';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/follow/[id] — follow / unfollow a user. */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: followingId } = await params;
  const result = await toggleFollow(followingId);
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
  const stats = await getFollowStats(followingId);
  return NextResponse.json({ ...result, ...stats });
}

/** GET /api/follow/[id] — follower/following counts + is-following for viewer. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: userId } = await params;
  const stats = await getFollowStats(userId);
  const following = await import('@/lib/social').then((m) => m.isFollowing(userId));
  return NextResponse.json({ ...stats, following: await following });
}
