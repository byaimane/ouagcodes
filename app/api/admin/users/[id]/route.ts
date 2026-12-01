import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  action: z.enum(['ban', 'unban']),
  /** e.g. "24h", "7d", or 'permanent'. Only used for action=ban. */
  ban_duration: z.string().max(32).optional(),
});

/** PATCH /api/admin/users/[id] — ban / unban a user. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdmin();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;

  if (id === ctx.user.id) {
    return NextResponse.json({ error: 'You cannot ban yourself.' }, { status: 400 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const ban_duration =
    parsed.data.action === 'unban'
      ? 'none'
      : parsed.data.ban_duration === 'permanent'
        ? '876000h'
        : parsed.data.ban_duration ?? '24h';

  const { error } = await ctx.admin.auth.admin.updateUserById(id, { ban_duration });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ ok: true, ban_duration });
}

/** DELETE /api/admin/users/[id] — delete a user (cascades profile + portfolio). */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdmin();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;

  if (id === ctx.user.id) {
    return NextResponse.json({ error: 'You cannot delete yourself.' }, { status: 400 });
  }

  const { error } = await ctx.admin.auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ ok: true });
}
