import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest) {
  const admin = createSupabaseAdminClient()
  if (!admin) return NextResponse.json({ configs: [] })

  // Try to get user id from session; fall back to empty string for now
  let userId = ''
  try {
    const { data: { user } } = await admin.auth.getUser()
    userId = user?.id ?? ''
  } catch {
    // ignore - return empty configs
  }

  const { data } = await admin
    .from('ai_configurations')
    .select('*')
    .eq('user_id', userId)

  const configs = (data ?? []).map((c: any) => ({
    id: c.id,
    provider: c.provider,
    model: c.model,
    is_default: c.is_default,
    usage_limit: c.usage_limit,
    usage_count: c.usage_count,
    last_used_at: c.last_used_at,
    key_configured: !!(c.api_key_encrypted && c.api_key_encrypted.length > 0),
  }))

  return NextResponse.json({ configs })
}