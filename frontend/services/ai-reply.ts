/**
 * AI reply suggestions for messaging.
 * TODO: Wire to backend `POST /api/ai/reply-suggestions` when available.
 */
export type ReplySuggestionContext = {
  peerName?: string
  lastMessages?: string[]
}

export async function fetchReplySuggestions(
  _ctx: ReplySuggestionContext,
): Promise<string[]> {
  // TODO: return (await api.post('/ai/reply-suggestions', _ctx)).data.suggestions
  void _ctx
  throw new Error('AI_REPLY_UNAVAILABLE')
}

export const FALLBACK_REPLY_SUGGESTIONS = [
  "Hi — great to connect!",
  "Would love to collaborate sometime.",
  'Thanks for reaching out!',
  'Interested — when are you free to chat?',
  'Your profile looks impressive. Let’s talk.',
]
