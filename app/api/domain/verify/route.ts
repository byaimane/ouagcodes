import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getServerUser } from '@/lib/supabase/server';
import { checkCustomDomainDns, verificationInstructions } from '@/lib/dns';
import { cacheDelete } from '@/lib/cache';
import { getRedis } from '@/lib/redis';
import type { Portfolio } from '@/types/portfolio';

export const runtime = 'nodejs'; // node:dns/promises requires Node runtime
export const dynamic = 'force-dynamic';

// Run DNS check (CNAME -> cname.ouag.codes + TXT ownership) and mark verified.
export async function POST(request: NextRequest) {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { domain?: string } = {};
  try {
    body = await request.json();
  } catch {
    /* allow empty body -> use saved domain */
  }

  const { data: portfolio } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  const p = portfolio as Portfolio | null;
  if (!p) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });

  const domain = (body.domain ?? p.custom_domain ?? '').trim().toLowerCase().replace(/\.$/, '');
  if (!domain) return NextResponse.json({ error: 'No custom domain set.' }, { status: 400 });
  const token = p.custom_domain_verification_token ?? '';
  if (!token) return NextResponse.json({ error: 'No verification token. Save the domain first.' }, { status: 400 });

  const result = await checkCustomDomainDns(domain, token);

  // persist verified flag
  await supabase
    .from('portfolios')
    .update({ custom_domain_verified: result.ok })
    .eq('id', p.id);

  // bust caches so middleware re-evaluates routing
  const r = getRedis();
  if (r) {
    try {
      await r.del(`ouag:domain:${domain}`);
    } catch {
      /* ignore */
    }
  }
  await Promise.all([cacheDelete(`ouag:view:${domain}`), cacheDelete(`ouag:view:${p.subdomain}`)]);
  revalidatePath(`/site/${domain}`);
  revalidatePath(`/site/${p.subdomain}`);

  return NextResponse.json({
    ok: result.ok,
    verified: result.ok,
    cnameOk: result.cnameOk,
    txtOk: result.txtOk,
    cnameRecords: result.cnameRecords,
    txtRecords: result.txtRecords,
    reason: result.reason,
    instructions: verificationInstructions(domain, token),
  });
}
