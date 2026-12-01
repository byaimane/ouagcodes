import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getServerUser } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const replySchema = z.object({ body: z.string().trim().min(1).max(8000) });

/** Recompute reply_count + last_activity_at after a write. */
async function syncThreadCounters(admin: SupabaseClient, threadId: string, touched = true) {
  const { count } = await admin
    .from('board_replies')
    .select('id', { count: 'exact', head: true })
    .eq('thread_id', threadId);

  const patch: Record<string, unknown> = { reply_count: count ?? 0 };
  if (touched) {
    patch.last_activity_at = new Date().toISOString();
  } else {
    // after a delete: newest remaining reply, else the thread itself
    const { data: latest } = await admin
      .from('board_replies')
      .select('created_at')
      .eq('thread_id', threadId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data: thread } = await admin
      .from('board_threads')
      .select('created_at')
      .eq('id', threadId)
      .maybeSingle();
    patch.last_activity_at = latest?.created_at ?? thread?.created_at ?? new Date().toISOString();
  }
  await admin.from('board_threads').update(patch).eq('id', threadId);
}

/** POST /api/board/[id] — reply to a thread. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: threadId } = await params;
  const { user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Sign in to reply.' }, { status: 401 });

  const limit = await rateLimit(`board:reply:${user.id}`, 15, 300);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Slow down — try again in a few minutes.' }, { status: 429 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = replySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });

  const { data: thread } = await admin
    .from('board_threads')
    .select('id')
    .eq('id', threadId)
    .maybeSingle();
  if (!thread) return NextResponse.json({ error: 'Thread not found' }, { status: 404 });

  const { error } = await admin
    .from('board_replies')
    .insert({ thread_id: threadId, author_id: user.id, body: parsed.data.body });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await syncThreadCounters(admin, threadId);
  revalidatePath('/board');
  revalidatePath(`/board/${threadId}`);
  return NextResponse.json({ ok: true });
}

/**
 * DELETE /api/board/[id]        — delete your own thread.
 * DELETE /api/board/[id]?reply=X — delete your own reply.
 */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: threadId } = await params;
  const { user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });

  const replyId = new URL(request.url).searchParams.get('reply');

  if (replyId) {
    const { data: reply } = await admin
      .from('board_replies')
      .select('id, author_id, thread_id')
      .eq('id', replyId)
      .maybeSingle();
    if (!reply) return NextResponse.json({ error: 'Reply not found' }, { status: 404 });
    if (reply.author_id !== user.id) return NextResponse.json({ error: 'Not your reply' }, { status: 403 });

    await admin.from('board_replies').delete().eq('id', replyId);
    await syncThreadCounters(admin, reply.thread_id, false);
    revalidatePath('/board');
    revalidatePath(`/board/${reply.thread_id}`);
    return NextResponse.json({ ok: true });
  }

  const { data: thread } = await admin
    .from('board_threads')
    .select('id, author_id')
    .eq('id', threadId)
    .maybeSingle();
  if (!thread) return NextResponse.json({ error: 'Thread not found' }, { status: 404 });
  if (thread.author_id !== user.id) return NextResponse.json({ error: 'Not your thread' }, { status: 403 });

  await admin.from('board_threads').delete().eq('id', threadId);
  revalidatePath('/board');
  return NextResponse.json({ ok: true });
}
