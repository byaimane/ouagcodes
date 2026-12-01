import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { auditLog } from '@/lib/social';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/** POST /api/auth/login — email + password login. */
export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await auditLog({
    action: 'auth_login',
    targetType: 'user',
    targetId: data.user?.id,
    meta: { email: parsed.data.email },
    ip: request.headers.get('x-forwarded-for') ?? undefined,
  });

  return NextResponse.json({ ok: true, user: data.user });
}
