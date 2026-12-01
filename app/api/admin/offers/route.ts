import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const offerSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  price_cents: z.number().int().min(0).max(100_000_000).optional(),
  currency: z.string().trim().min(1).max(8).optional(),
  billing_period: z.enum(['one_time', 'monthly', 'yearly']).optional(),
  features: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().min(-1000).max(1000).optional(),
});

export async function GET() {
  const ctx = await requireAdmin();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { data, error } = await ctx.admin.from('offers').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, offers: data ?? [] });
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
  const parsed = offerSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data, error } = await ctx.admin
    .from('offers')
    .insert({
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      price_cents: parsed.data.price_cents ?? 0,
      currency: parsed.data.currency ?? 'usd',
      billing_period: parsed.data.billing_period ?? 'one_time',
      features: parsed.data.features ?? [],
      is_active: parsed.data.is_active ?? true,
      sort_order: parsed.data.sort_order ?? 0,
    })
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  revalidatePath('/pricing');
  revalidatePath('/admin/offers');
  return NextResponse.json({ ok: true, offer: data });
}
