import { NextResponse, type NextRequest } from 'next/server';
import { toggleLike, getLikeStats } from '@/lib/social';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Target = 'portfolio' | 'project';

/** POST /api/like/[targetType]/[id] — like / unlike. */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ targetType: string; id: string }> },
) {
  const { targetType, id } = await params;
  if (targetType !== 'portfolio' && targetType !== 'project') {
    return NextResponse.json({ error: 'Invalid target type' }, { status: 400 });
  }
  const result = await toggleLike(targetType as Target, id);
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
  const stats = await getLikeStats(targetType as Target, id);
  return NextResponse.json({ ...result, ...stats });
}

/** GET /api/like/[targetType]/[id] — like count + liked state. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ targetType: string; id: string }> },
) {
  const { targetType, id } = await params;
  if (targetType !== 'portfolio' && targetType !== 'project') {
    return NextResponse.json({ error: 'Invalid target type' }, { status: 400 });
  }
  return NextResponse.json(await getLikeStats(targetType as Target, id));
}
