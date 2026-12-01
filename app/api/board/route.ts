import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getServerUser } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const threadSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(1).max(12000),
  tags: z.array(z.string().trim().min(1).max(24)).max(5).optional(),
});

/**
 * POST /api/board — create a discussion thread.
 * Session auth, then the service role writes (no client write policies exist).
 */
export async function POST(request: NextRequest) {
  const { user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Sign in to post.' }, { status: 401 });

  const limit = await rateLimit(`board:thread:${user.id}`, 5, 300);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many threads — try again in a few minutes.' }, { status: 429 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = threadSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });

  const { data, error } = await admin
    .from('board_threads')
    .insert({
      author_id: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
      tags: parsed.data.tags ?? [],
    })
    .select('id')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  revalidatePath('/board');
  return NextResponse.json({ ok: true, id: data.id });
}
