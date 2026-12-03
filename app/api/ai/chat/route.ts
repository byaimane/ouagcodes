import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { decryptSecret } from '@/lib/crypto'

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

  const { provider, model, messages } = body
  if (!provider || !model || !messages?.length) {
    return NextResponse.json({ error: 'provider, model, and messages are required' }, { status: 400 })
  }

  // Find the user's config for this provider+model
  const { data: config } = await admin
    .from('ai_configurations')
    .select('api_key_encrypted, usage_count, id')
    .eq('user_id', '')
    .eq('provider', provider)
    .eq('model', model)
    .maybeSingle()
  if (!config || !config.api_key_encrypted) {
    return NextResponse.json({ error: 'AI key not configured for this provider/model' }, { status: 400 })
  }

  // Decrypt the key
  const key = decryptSecret(config.api_key_encrypted as string)

  // Prepare provider-specific request
  let response

  // OpenAI Chat Completion
  if (provider === 'openai') {
    const openAIRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
      }),
    })
    if (!openAIRes.ok) {
      const err = await openAIRes.text()
      return NextResponse.json({ error: `OpenAI error: ${err}` }, { status: 500 })
    }
    response = await openAIRes.json()
  }
  // Anthropic Messages
  else if (provider === 'anthropic') {
    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'output-100k-tokens'
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        temperature: 0.7,
        messages: messages.map((m: { role: string; content: string }) => ({
          role: m.role === 'system' ? 'system' : 'user',
          content: m.content,
        })),
      }),
    })
    if (!anthropicRes.ok) {
      const err = await anthropicRes.text()
      return NextResponse.json({ error: `Anthropic error: ${err}` }, { status: 500 })
    }
    response = await anthropicRes.json()
  }
  // Google Gemini
  else if (provider === 'google') {
    const geminiModel = model.includes('flash') ? 'gemini-1.5-flash' : 'gemini-1.5-pro'
    const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: messages.map((m: { role: string; content: string }) => ({
          role: m.role === 'system' ? 'user' : m.role,
          parts: [{ text: m.content }],
        })),
      }),
    })
    if (!geminiRes.ok) {
      const err = await geminiRes.text()
      return NextResponse.json({ error: `Gemini error: ${err}` }, { status: 500 })
    }
    response = await geminiRes.json()
  }
  else {
    return NextResponse.json({ error: 'Unsupported provider' }, { status: 400 })
  }

  // Increment usage count
  const newUsage = (config.usage_count ?? 0) + 1
  await admin.from('ai_configurations').update({
    usage_count: newUsage,
    last_used_at: new Date().toISOString(),
  }).eq('id', config.id as string)

  // Extract response text safely
  let responseText = ''
  if (response.choices?.[0]?.message?.content) {
    responseText = response.choices[0].message.content
  } else if (response.candidates?.[0]?.content?.parts?.[0]?.text) {
    responseText = response.candidates[0].content.parts[0].text
  } else if (response.text) {
    responseText = response.text
  } else {
    responseText = JSON.stringify(response)
  }

  return NextResponse.json({
    response: responseText,
    model,
    provider,
    usage_count: newUsage,
  })
}