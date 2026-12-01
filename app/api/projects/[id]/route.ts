import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getServerUser } from '@/lib/supabase/server';
import { cacheDelete } from '@/lib/cache';
import type { Portfolio } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    repo_url: z.string().trim().url().max(500),
    description: z.string().trim().max(1000).nullable(),
    live_demo_url: z.string().trim().url().max(500).nullable(),
    primary_language: z.string().trim().max(60).nullable(),
    stars: z.number().int().min(0).max(10_000_000),
    forks: z.number().int().min(0).max(10_000_000),
    topics: z.array(z.string().trim().min(1).max(40)).max(10),
    is_featured: z.boolean(),
  })
  .partial();

/** Load the project + parent portfolio, verifying the caller owns the portfolio. */
async function loadOwnedProject(supabase: Awaited<ReturnType<typeof getServerUser>>['supabase'], userId: string, id: string) {
  const { data } = await supabase
    .from('synced_projects')
    .select('*, portfolios(id, user_id)')
    .eq('id', id)
    .maybeSingle();
  const row = data as (Record<string, unknown> & { portfolios: { id: string; user_id: string } | null }) | null;
  if (!row || row.portfolios?.user_id !== userId) return null;
  return row;
}

async function bust(supabase: Awaited<ReturnType<typeof getServerUser>>['supabase'], p: Portfolio) {
  await cacheDelete(`ouag:view:${p.subdomain}`);
  if (p.custom_domain) await cacheDelete(`ouag:view:${p.custom_domain}`);
  revalidatePath(`/site/${p.subdomain}`);
  revalidatePath('/directory');
}

/** PATCH /api/projects/[id] — edit a project (manual entries fully editable). */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const row = await loadOwnedProject(supabase, user.id, id);
  if (!row) return NextResponse.json({ error: 'Project not found' }, { status: 404 });

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  const { error } = await supabase.from('synced_projects').update(parsed.data).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { data: portfolio } = await supabase
    .from('portfolios')
    .select('*')
    .eq('id', row.portfolios!.id)
    .maybeSingle();
  if (portfolio) await bust(supabase, portfolio as Portfolio);

  return NextResponse.json({ ok: true });
}

/** DELETE /api/projects/[id] — remove a project. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const row = await loadOwnedProject(supabase, user.id, id);
  if (!row) return NextResponse.json({ error: 'Project not found' }, { status: 404 });

  const { error } = await supabase.from('synced_projects').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { data: portfolio } = await supabase
    .from('portfolios')
    .select('*')
    .eq('id', row.portfolios!.id)
    .maybeSingle();
  if (portfolio) await bust(supabase, portfolio as Portfolio);

  return NextResponse.json({ ok: true });
}
