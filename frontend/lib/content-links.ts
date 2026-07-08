/** Deep links for platform content (client-safe). */

export function getOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}

export function getPostLink(postId: string): string {
  return `${getOrigin()}/posts/${postId}`
}

export function getEcosystemPostLink(postId: string): string {
  return getPostLink(postId)
}

export function getDiscussionLink(discussionId: string): string {
  return `${getOrigin()}/communities/discussions/${discussionId}`
}

export function getDiscussionCommentLink(discussionId: string, commentId: string): string {
  return `${getDiscussionLink(discussionId)}#comment-${commentId}`
}

export function getFeedCommentLink(postId: string, commentId: string): string {
  return `${getPostLink(postId)}#comment-${commentId}`
}

export function getProfileLink(userId: string): string {
  return `${getOrigin()}/users/${userId}`
}
