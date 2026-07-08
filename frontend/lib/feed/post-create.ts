import { POST_TYPE_LABELS } from '@/lib/mappers/posts'

export const FEED_POST_TYPES = ['text', 'image', 'poll'] as const

export type FeedCreatePostType = (typeof FEED_POST_TYPES)[number]

export function feedPostTypesForRole(_role?: string | null): { id: FeedCreatePostType; label: string }[] {
  return FEED_POST_TYPES.map((id) => ({
    id,
    label: POST_TYPE_LABELS[id] || id,
  }))
}

export function normalizeFeedPostType(_role: string | null | undefined, postType: string): FeedCreatePostType {
  return FEED_POST_TYPES.includes(postType as FeedCreatePostType)
    ? (postType as FeedCreatePostType)
    : 'text'
}
