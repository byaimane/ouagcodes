import { NextResponse } from 'next/server';
import { requireAdmin, listAdminUsers } from '@/lib/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/admin/users?q=&page=&per_page= */
export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
  const perPage = Math.min(1000, Math.max(1, Number(url.searchParams.get('per_page') ?? '200')));
  const q = (url.searchParams.get('q') ?? '').trim();

  const users = await listAdminUsers(ctx.admin, { page, perPage, q });
  return NextResponse.json({ ok: true, users, page, per_page: perPage });
}
