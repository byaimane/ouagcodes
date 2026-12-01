import { NextResponse, type NextRequest } from 'next/server';
import { sendContactMessage, rateLimitContact } from '@/lib/contact';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/contact — send a contact message to a portfolio owner. */
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') ?? 'unknown';
  const limit = await rateLimitContact(ip);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many messages — try again later.' }, { status: 429 });
  }

  let body: { portfolioId?: string; name?: string; email?: string; subject?: string; message?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!body.portfolioId || !body.name || !body.email || !body.subject || !body.message) {
    return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
  }

  return sendContactMessage(body.portfolioId, {
    name: body.name,
    email: body.email,
    subject: body.subject,
    message: body.message,
  }).then((result) => {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  });
}
