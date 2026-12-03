// ============================================================================
// AI types — OUAGcodes multi-provider AI
// ============================================================================

export interface Aiconfig {
  id: string
  provider: 'openai' | 'anthropic' | 'google'
  model: string
  is_default: boolean
  usage_limit: number | null
  usage_count: number
  last_used_at: string | null
  key_configured: boolean
}

export interface AiChatRequest {
  provider: 'openai' | 'anthropic' | 'google'
  model: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
}

export interface AiChatResponse {
  response: string
  model: string
  provider: string
  usage_count: number
}

export interface AiUsage {
  usage_count: number
  usage_limit: number | null
  remaining: number
  last_used_at: string | null
}