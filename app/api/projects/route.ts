import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getServerUser } from '@/lib/supabase/server';
import { cacheDelete } from '@/lib/cache';
import type { Portfolio } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Reorder / feature existing repos. */
const updatesSchema = z.object({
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

/** Manually add a repo / project to the directory (provider = 'manual'). */
const createSchema = z.object({
  action: z.literal('create'),
  project: z
    .object({
      name: z.string().trim().min(1).max(120),
      repo_url: z.string().trim().url().max(500),
      description: z.string().trim().max(1000).optional(),
      live_demo_url: z.string().trim().url().max(500).optional(),
      primary_language: z.string().trim().max(60).optional(),
      stars: z.number().int().min(0).max(10_000_000).optional(),
      forks: z.number().int().min(0).max(10_000_000).optional(),
      topics: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
      is_featured: z.boolean().optional(),
    })
    .strict(),
});

const MANUAL_LIMIT = 200;

async function bustPortfolioCache(supabase: Awaited<ReturnType<typeof getServerUser>>['supabase'], p: Portfolio) {
  await cacheDelete(`ouag:view:${p.subdomain}`);
  if (p.custom_domain) await cacheDelete(`ouag:view:${p.custom_domain}`);
  revalidatePath(`/site/${p.subdomain}`);
  revalidatePath('/directory');
}

export async function POST(request: NextRequest) {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // verify portfolio ownership
  const { data: portfolio } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  if (!portfolio) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
  const p = portfolio as Portfolio;

  // ---- create: manually add a repo / project --------------------------------
  const createParsed = createSchema.safeParse(json);
  if (createParsed.success) {
    const { count } = await supabase
      .from('synced_projects')
      .select('id', { count: 'exact', head: true })
      .eq('portfolio_id', p.id)
      .eq('provider', 'manual');
    if ((count ?? 0) >= MANUAL_LIMIT) {
      return NextResponse.json({ error: `Manual project limit reached (${MANUAL_LIMIT}).` }, { status: 400 });
    }

    // append at the end of the current ordering
    const { data: last } = await supabase
      .from('synced_projects')
      .select('display_order')
      .eq('portfolio_id', p.id)
      .order('display_order', { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextOrder = (last?.display_order ?? -1) + 1;

    const np = createParsed.data.project;
    const { data: created, error } = await supabase
      .from('synced_projects')
      .insert({
        portfolio_id: p.id,
        provider: 'manual',
        repo_id: `manual-${randomUUID()}`,
        name: np.name,
        repo_url: np.repo_url,
        description: np.description ?? null,
        live_demo_url: np.live_demo_url ?? null,
        primary_language: np.primary_language ?? null,
        stars: np.stars ?? 0,
        forks: np.forks ?? 0,
        topics: np.topics ?? [],
        is_featured: np.is_featured ?? false,
        display_order: nextOrder,
      })
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await bustPortfolioCache(supabase, p);
    return NextResponse.json({ ok: true, project: created });
  }

  // ---- updates: reorder / toggle featured -----------------------------------
  const parsed = updatesSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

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

  await bustPortfolioCache(supabase, p);
  return NextResponse.json({ ok: true });
}
