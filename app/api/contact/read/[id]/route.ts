import { NextResponse, type NextRequest } from 'next/server';
import { markContactMessageRead } from '@/lib/contact';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** PATCH /api/contact/read/[id] — mark a contact message read (portfolio owner only). */
export async function PATCH(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return markContactMessageRead(id).then((result) => {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  });
}
