import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { auditLog } from '@/lib/social';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  full_name: z.string().trim().min(1).max(120).optional(),
});

/** POST /api/auth/signup — email + password signup. */
export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name ?? null },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/auth/callback`,
    },
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await auditLog({
    action: 'auth_signup',
    targetType: 'user',
    targetId: data.user?.id,
    meta: { email: parsed.data.email },
    ip: request.headers.get('x-forwarded-for') ?? undefined,
  });

  return NextResponse.json({ ok: true, user: data.user });
}
