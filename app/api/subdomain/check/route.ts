import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isValidSubdomain, slugify, isReservedSubdomain } from '@/lib/domains';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('name') ?? '';
  const name = slugify(raw);

  if (!name || !isValidSubdomain(name)) {
    return NextResponse.json({ name, valid: false, available: false, reserved: isReservedSubdomain(name) });
  }

  const admin = createSupabaseAdminClient() ?? (await createSupabaseServerClient());

  // check against profiles.username and portfolios.subdomain
  const [{ data: profileHit }, { data: portfolioHit }] = await Promise.all([
    admin.from('profiles').select('id').eq('username', name).limit(1).maybeSingle(),
    admin.from('portfolios').select('id').eq('subdomain', name).limit(1).maybeSingle(),
  ]);

  const taken = Boolean(profileHit || portfolioHit);
  return NextResponse.json({ name, valid: true, available: !taken, reserved: false });
}
