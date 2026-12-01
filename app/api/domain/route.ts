import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'node:crypto';
import { getServerUser } from '@/lib/supabase/server';
import { cacheDelete } from '@/lib/cache';
import { getRedis } from '@/lib/redis';
import { isValidCustomDomain } from '@/lib/domains';
import { verificationInstructions } from '@/lib/dns';
import type { Portfolio } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Set / update custom domain — free for everyone.
export async function POST(request: NextRequest) {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { domain?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const domain = (body.domain ?? '').trim().toLowerCase().replace(/\.$/, '');
  if (!isValidCustomDomain(domain)) return NextResponse.json({ error: 'Invalid domain.' }, { status: 400 });

  const { data: portfolio } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  if (!portfolio) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
  const p = portfolio as Portfolio;

  // ensure not claimed by another tenant
  const { data: clash } = await supabase.from('portfolios').select('id').eq('custom_domain', domain).neq('user_id', user.id).limit(1).maybeSingle();
  if (clash) return NextResponse.json({ error: 'Domain already in use.' }, { status: 409 });

  const token = p.custom_domain_verification_token || randomBytes(16).toString('hex');

  const { error } = await supabase
    .from('portfolios')
    .update({ custom_domain: domain, custom_domain_verified: false, custom_domain_verification_token: token })
    .eq('id', p.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  // bust caches
  await Promise.all([cacheDelete(`ouag:view:${p.subdomain}`), clearDomainCache(domain), clearDomainCache(p.custom_domain ?? '')]);
  revalidatePath(`/site/${p.subdomain}`);

  return NextResponse.json({
    ok: true,
    domain,
    verified: false,
    verificationToken: token,
    instructions: verificationInstructions(domain, token),
  });
}

// Remove custom domain
export async function DELETE() {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: portfolio } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  const p = portfolio as Portfolio | null;
  if (!p) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });

  await supabase
    .from('portfolios')
    .update({ custom_domain: null, custom_domain_verified: false })
    .eq('id', p.id);

  await Promise.all([cacheDelete(`ouag:view:${p.subdomain}`), p.custom_domain ? cacheDelete(`ouag:view:${p.custom_domain}`) : Promise.resolve(), clearDomainCache(p.custom_domain ?? '')]);
  return NextResponse.json({ ok: true });
}

async function clearDomainCache(domain: string) {
  if (!domain) return;
  const r = getRedis();
  if (r) {
    try {
      await r.del(`ouag:domain:${domain}`);
    } catch {
      /* ignore */
    }
  }
  await cacheDelete(`ouag:view:${domain}`);
}
