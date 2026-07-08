import { ECOSYSTEM_CREATOR_ROLES } from '@/lib/ecosystem'
import { POST_TYPE_LABELS } from '@/lib/mappers/posts'

/** Post types any authenticated user may create on the main feed. */
export const GENERAL_FEED_POST_TYPES = ['text', 'poll', 'image'] as const

/** Ecosystem-style types restricted to professional roles. */
export const RESTRICTED_FEED_POST_TYPES = [
  'startup_update',
  'funding',
  'product_launch',
  'event',
  'hiring',
  'opportunity',
] as const

export type FeedCreatePostType = (typeof GENERAL_FEED_POST_TYPES)[number] | (typeof RESTRICTED_FEED_POST_TYPES)[number]

export function canCreateRestrictedFeedPosts(role?: string | null): boolean {
  const r = (role || '').toLowerCase()
  return (ECOSYSTEM_CREATOR_ROLES as readonly string[]).includes(r)
}

export function feedPostTypesForRole(role?: string | null): { id: FeedCreatePostType; label: string }[] {
  const base = [
    { id: 'text' as const, label: POST_TYPE_LABELS.text },
    { id: 'image' as const, label: POST_TYPE_LABELS.image },
    { id: 'poll' as const, label: POST_TYPE_LABELS.poll },
  ]
  if (!canCreateRestrictedFeedPosts(role)) {
    return base
  }
  return [
    ...base,
    { id: 'startup_update' as const, label: POST_TYPE_LABELS.startup_update },
    { id: 'funding' as const, label: POST_TYPE_LABELS.funding },
    { id: 'product_launch' as const, label: POST_TYPE_LABELS.product_launch },
    { id: 'event' as const, label: POST_TYPE_LABELS.event },
  ]
}

export function normalizeFeedPostType(
  role: string | null | undefined,
  postType: string
): string {
  const allowed = feedPostTypesForRole(role).map((t) => t.id)
  if (allowed.includes(postType as FeedCreatePostType)) return postType
  return 'text'
}
