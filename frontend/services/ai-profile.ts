/**
 * AI profile improvement helpers.
 * TODO: Wire to backend `POST /api/ai/improve-profile` when available.
 */
export type ProfileImprovePayload = {
  bio?: string
  skills?: string[]
  role?: string
  headline?: string
}

export type ProfileImproveResponse = {
  bio_suggestion?: string
  skill_suggestions?: string[]
  tips?: string[]
}

export async function improveProfileDraft(
  _payload: ProfileImprovePayload,
): Promise<ProfileImproveResponse> {
  // TODO: return (await api.post('/ai/improve-profile', _payload)).data
  void _payload
  throw new Error('AI_PROFILE_UNAVAILABLE')
}

export const PROFILE_IMPROVE_TIPS = [
  'Add a clear one-line headline that states your role and focus.',
  'List 5–8 skills that match roles you want to attract.',
  'Link GitHub / LinkedIn so collaborators can verify your work.',
  'Write a short bio with proof: shipped product, research, or traction.',
]
