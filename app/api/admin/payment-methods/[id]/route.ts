import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z
  .object({
    kind: z.enum(['paypal', 'bank', 'card', 'crypto', 'other']),
    label: z.string().trim().min(1).max(120),
    instructions: z.string().trim().max(4000).nullable(),
    details: z.record(z.unknown()),
    payment_url: z.string().trim().url().max(500).nullable(),
    is_active: z.boolean(),
    sort_order: z.number().int().min(-1000).max(1000),
  })
  .partial();

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdmin();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (Object.keys(parsed.data).length === 0) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

  const { error } = await ctx.admin.from('payment_methods').update(parsed.data).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  revalidatePath('/pricing');
  revalidatePath('/admin/payment-methods');
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdmin();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;

  const { error } = await ctx.admin.from('payment_methods').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  revalidatePath('/pricing');
  revalidatePath('/admin/payment-methods');
  return NextResponse.json({ ok: true });
}
