import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { encryptSecret } from '@/lib/crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const admin = createSupabaseAdminClient()
  if (!admin) return NextResponse.json({ error: 'Server not configured' }, { status: 500 })

  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { provider, model, apiKey } = body
  if (!provider || !model || !apiKey) {
    return NextResponse.json({ error: 'provider, model, and apiKey are required' }, { status: 400 })
  }

  // Validate provider+model
  const validProviders: Record<string, string[]> = {
    openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    anthropic: ['claude-3-opus-20240229', 'claude-3-sonnet-20240229', 'claude-3-haiku-20240307'],
    google: ['gemini-1.5-flash', 'gemini-1.5-pro'],
  }

  if (!validProviders[provider] || !validProviders[provider].includes(model)) {
    return NextResponse.json({ error: 'Invalid provider or model' }, { status: 400 })
  }

  // Encrypt the API key
  const encryptedKey = encryptSecret(apiKey)

  // Upsert the config — one row per (user_id, provider, model)
  const { error } = await admin.from('ai_configurations').upsert({
    user_id: '',
    provider,
    model,
    api_key_encrypted: encryptedKey,
    is_default: false,
  }, { onConflict: 'user_id, provider, model' })

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  return NextResponse.json({ ok: true, provider, model })
}