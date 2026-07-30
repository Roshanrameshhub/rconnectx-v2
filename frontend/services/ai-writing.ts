import { api } from '@/services/api'

/**
 * AI writing helpers for the feed composer.
 * TODO: Backend endpoint `POST /api/ai/improve-post` (and optional tone variants)
 * is not available yet. UI is wired; calls will surface a clear unavailable state.
 */
export type ImprovePostPayload = {
  content: string
  tone?: 'professional' | 'casual' | 'concise' | 'founder'
}

export type ImprovePostResponse = {
  improved: string
  suggestions?: string[]
}

export async function improvePostDraft(payload: ImprovePostPayload): Promise<ImprovePostResponse> {
  // TODO: Replace with real backend when available:
  // return (await api.post<ImprovePostResponse>('/ai/improve-post', payload)).data
  void api
  void payload
  throw new Error('AI_WRITING_UNAVAILABLE')
}

export const AI_WRITING_PROMPTS = [
  { id: 'tighten', label: 'Make it concise', tone: 'concise' as const },
  { id: 'pro', label: 'More professional', tone: 'professional' as const },
  { id: 'founder', label: 'Founder voice', tone: 'founder' as const },
  { id: 'casual', label: 'Friendlier tone', tone: 'casual' as const },
]
