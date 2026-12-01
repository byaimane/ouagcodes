import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { persistSync, resolveProviderToken, syncProvider } from '@/lib/sync';
import { cacheDelete } from '@/lib/cache';
import type { Portfolio, Provider } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Daily background sync (cron). Secured with CRON_SECRET.
 * Vercel cron sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get('authorization') ?? '';
    const provided = auth.replace(/^Bearer\s+/i, '');
    if (provided !== secret) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Supabase service role not configured' }, { status: 503 });

  const { data: portfolios, error } = await admin
    .from('portfolios')
    .select('*')
    .eq('is_published', true)
    .not('provider', 'is', null);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const results: Array<{ subdomain: string; ok: boolean; error?: string }> = [];

  for (const row of (portfolios ?? []) as Portfolio[]) {
    try {
      const provider = (row.provider ?? 'github') as Provider;
      const token = await resolveProviderToken(admin, row.user_id, provider, null);
      if (!token) {
        results.push({ subdomain: row.subdomain, ok: false, error: 'no token' });
        continue;
      }
      const normalized = await syncProvider(provider, token, row.provider_username, { force: true, username: row.provider_username ?? undefined });
      await persistSync(admin, row.user_id, row.id, normalized);
      await cacheDelete(`ouag:view:${row.subdomain}`);
      revalidatePath(`/site/${row.subdomain}`);
      results.push({ subdomain: row.subdomain, ok: true });
    } catch (err) {
      results.push({ subdomain: row.subdomain, ok: false, error: err instanceof Error ? err.message : 'unknown' });
    }
  }

  return NextResponse.json({ ok: true, processed: results.length, results });
}
