import { NextResponse, type NextRequest } from 'next/server';
import { getServerUser } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { resolveProviderToken, syncProvider, persistSync } from '@/lib/sync';
import type { Provider } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/sync/now — manual sync for the signed-in user's connected provider. */
export async function POST(request: NextRequest) {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { provider?: Provider };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const provider = body.provider ?? 'github';

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });

  const token = await resolveProviderToken(admin, user.id, provider);
  if (!token) return NextResponse.json({ error: `${provider} not connected` }, { status: 400 });

  const { data: portfolio } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  if (!portfolio) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });

  const normalized = await syncProvider(provider, token, portfolio.provider_username ?? null, {
    force: true,
  });
  await persistSync(admin, user.id, portfolio.id, normalized);
  return NextResponse.json({ ok: true, syncedAt: new Date().toISOString() });
}
