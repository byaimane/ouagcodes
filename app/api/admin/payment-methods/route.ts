import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const pmSchema = z.object({
  kind: z.enum(['paypal', 'bank', 'card', 'crypto', 'other']),
  label: z.string().trim().min(1).max(120),
  instructions: z.string().trim().max(4000).optional().nullable(),
  details: z.record(z.unknown()).optional(),
  payment_url: z.string().trim().url().max(500).optional().nullable(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().min(-1000).max(1000).optional(),
});

export async function GET() {
  const ctx = await requireAdmin();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { data, error } = await ctx.admin
    .from('payment_methods')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, payment_methods: data ?? [] });
}

export async function POST(request: NextRequest) {
  const ctx = await requireAdmin();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = pmSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data, error } = await ctx.admin
    .from('payment_methods')
    .insert({
      kind: parsed.data.kind,
      label: parsed.data.label,
      instructions: parsed.data.instructions ?? null,
      details: parsed.data.details ?? {},
      payment_url: parsed.data.payment_url ?? null,
      is_active: parsed.data.is_active ?? true,
      sort_order: parsed.data.sort_order ?? 0,
    })
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  revalidatePath('/pricing');
  revalidatePath('/admin/payment-methods');
  return NextResponse.json({ ok: true, payment_method: data });
}
