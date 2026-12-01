import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { auditLog } from '@/lib/social';
import { resolveProviderToken, syncProvider, persistSync } from '@/lib/sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/webhook/github — GitHub repository webhook -> re-sync linked portfolios. */
export async function POST(request: NextRequest) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  const signature = request.headers.get('x-hub-signature-256');
  const payload = await request.text();

  if (secret && signature) {
    const crypto = await import('node:crypto');
    const hmac = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const expected = `sha256=${hmac}`;
    let diff = 0;
    for (let i = 0; i < Math.min(signature.length, expected.length); i++)
      diff |= signature.charCodeAt(i) ^ expected.charCodeAt(i);
    if (diff !== 0 || signature.length !== expected.length) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }
  }

  let body: any;
  try {
    body = JSON.parse(payload);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const senderLogin = body?.sender?.login;
  const repoFullName = body?.repository?.full_name;
  const action = body?.action;

  if (!senderLogin) return NextResponse.json({ error: 'No sender' }, { status: 400 });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });

  const { data: portfolios } = await admin
    .from('portfolios')
    .select('id, user_id, subdomain, provider_username')
    .eq('provider', 'github')
    .eq('provider_username', senderLogin);

  const synced: string[] = [];
  for (const p of (portfolios ?? [])) {
    const portfolio = p as { id: string; user_id: string; subdomain: string; provider_username: string | null };
    synced.push(portfolio.id);
    void (async () => {
      const token = await resolveProviderToken(admin, portfolio.user_id, 'github');
      if (!token) return;
      const normalized = await syncProvider('github', token, portfolio.provider_username ?? null, {
        force: true,
      });
      await persistSync(admin, portfolio.user_id, portfolio.id, normalized);
    })();
  }

  await auditLog({
    action: 'github_webhook',
    targetType: 'repository',
    targetId: repoFullName ?? undefined,
    meta: { sender: senderLogin, action, repo: repoFullName, syncedPortfolios: synced },
    ip: request.headers.get('x-forwarded-for') ?? undefined,
  });

  return NextResponse.json({ ok: true, synced: synced.length });
}
