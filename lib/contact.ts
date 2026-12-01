// ============================================================================
// Contact messages — visitor -> portfolio owner
// ============================================================================

import { createSupabaseAdminClient } from './supabase/admin';
import { getServerUser } from './supabase/server';
import { rateLimit } from './rate-limit';

export async function sendContactMessage(portfolioId: string, body: {
  name: string;
  email: string;
  subject: string;
  message: string;
}) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  const { data: portfolio } = await admin
    .from('portfolios')
    .select('user_id')
    .eq('id', portfolioId)
    .maybeSingle();
  if (!portfolio) return { error: 'Portfolio not found', status: 404 as const };

  const { error } = await admin.from('contact_messages').insert({
    portfolio_id: portfolioId,
    name: body.name.trim(),
    email: body.email.trim(),
    subject: body.subject.trim(),
    message: body.message.trim(),
  });
  if (error) return { error: error.message, status: 400 as const };

  return { ok: true };
}

export async function getContactMessages(portfolioId: string) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const, messages: [] as any[] };

  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const, messages: [] };

  const { data, error } = await admin
    .from('contact_messages')
    .select('*')
    .eq('portfolio_id', portfolioId)
    .order('created_at', { ascending: false });
  if (error) return { error: error.message, status: 400 as const, messages: [] };

  return { messages: data ?? [] };
}

export async function markContactMessageRead(messageId: string) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };
  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  // verify ownership via portfolio
  const { data: msg } = await admin
    .from('contact_messages')
    .select('portfolio_id')
    .eq('id', messageId)
    .maybeSingle();
  if (!msg) return { error: 'Not found', status: 404 as const };

  const { data: portfolio } = await admin
    .from('portfolios')
    .select('user_id')
    .eq('id', (msg as { portfolio_id: string }).portfolio_id)
    .maybeSingle();
  if (!portfolio || (portfolio as { user_id: string }).user_id !== user.id) {
    return { error: 'Forbidden', status: 403 as const };
  }

  await admin.from('contact_messages').update({ read: true }).eq('id', messageId);
  return { ok: true };
}

export async function rateLimitContact(ip: string) {
  return rateLimit(`contact:${ip}`, 5, 300);
}
