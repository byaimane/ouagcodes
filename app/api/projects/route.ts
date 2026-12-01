import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getServerUser } from '@/lib/supabase/server';
import { cacheDelete } from '@/lib/cache';
import type { Portfolio } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  updates: z
    .array(
      z.object({
        id: z.string().uuid(),
        is_featured: z.boolean().optional(),
        display_order: z.number().int().min(0).optional(),
      }),
    )
    .min(1)
    .max(500),
});

/** Reorder / toggle featured repos. */
export async function POST(request: NextRequest) {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  // verify portfolio ownership
  const { data: portfolio } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  if (!portfolio) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
  const p = portfolio as Portfolio;

  // ensure ids belong to this portfolio
  const { data: owned } = await supabase.from('synced_projects').select('id').eq('portfolio_id', p.id);
  const ownedIds = new Set((owned ?? []).map((r: { id: string }) => r.id));

  for (const u of parsed.data.updates) {
    if (!ownedIds.has(u.id)) continue;
    const patch: Record<string, unknown> = {};
    if (u.is_featured !== undefined) patch.is_featured = u.is_featured;
    if (u.display_order !== undefined) patch.display_order = u.display_order;
    if (Object.keys(patch).length) await supabase.from('synced_projects').update(patch).eq('id', u.id);
  }

  await cacheDelete(`ouag:view:${p.subdomain}`);
  if (p.custom_domain) await cacheDelete(`ouag:view:${p.custom_domain}`);
  revalidatePath(`/site/${p.subdomain}`);

  return NextResponse.json({ ok: true });
}
