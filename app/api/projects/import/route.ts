import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'node:crypto';
import { getServerUser } from '@/lib/supabase/server';
import { cacheDelete } from '@/lib/cache';
import { rateLimit } from '@/lib/rate-limit';
import { importRepoFromGitLink, GitImportError } from '@/lib/git-import';
import type { Portfolio } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/projects/import — paste a git link, import EVERYTHING about the repo.
 *   body: { repo_url, create?: boolean }
 *   create=false (default): just return the normalized info for review.
 *   create=true: also add it to your directory as a manual project.
 */
export async function POST(request: NextRequest) {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const limit = await rateLimit(`projects:import:${user.id}`, 30, 300);
  if (!limit.allowed) return NextResponse.json({ error: 'Too many imports — slow down.' }, { status: 429 });

  let body: { repo_url?: string; create?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const repoUrl = (body.repo_url ?? '').trim();
  if (!repoUrl) return NextResponse.json({ error: 'repo_url is required' }, { status: 400 });

  let imported;
  try {
    imported = await importRepoFromGitLink(repoUrl);
  } catch (err) {
    if (err instanceof GitImportError) return NextResponse.json({ error: err.message }, { status: err.status === 404 ? 404 : 400 });
    return NextResponse.json({ error: (err as Error).message ?? 'Import failed' }, { status: 400 });
  }

  if (!body.create) return NextResponse.json({ ok: true, imported });

  // create a manual project carrying all imported info
  const { data: portfolio } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  if (!portfolio) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
  const p = portfolio as Portfolio;

  const { data: last } = await supabase
    .from('synced_projects')
    .select('display_order')
    .eq('portfolio_id', p.id)
    .order('display_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = (last?.display_order ?? -1) + 1;

  const { data: created, error } = await supabase
    .from('synced_projects')
    .insert({
      portfolio_id: p.id,
      provider: 'manual',
      repo_id: `manual-${randomUUID()}`,
      name: imported.name,
      repo_url: imported.repo_url,
      description: imported.description,
      live_demo_url: imported.live_demo_url,
      primary_language: imported.primary_language,
      stars: imported.stars,
      forks: imported.forks,
      topics: imported.topics.slice(0, 10),
      is_featured: false,
      display_order: nextOrder,
    })
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await cacheDelete(`ouag:view:${p.subdomain}`);
  if (p.custom_domain) await cacheDelete(`ouag:view:${p.custom_domain}`);
  revalidatePath(`/site/${p.subdomain}`);
  revalidatePath('/directory');

  return NextResponse.json({ ok: true, project: created, imported });
}
