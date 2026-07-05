export const DISCUSSION_CARD_CLASS =
  'rounded-2xl border border-border/40 bg-gradient-to-br from-background/90 via-background/70 to-primary/5 shadow-sm backdrop-blur-xl transition-shadow hover:border-primary/25 hover:shadow-lg hover:shadow-primary/10'

export const DISCUSSION_PANEL_CLASS =
  'rounded-2xl border border-border/40 bg-background/60 backdrop-blur-xl'

export function getDiscussionUrl(discussionId: string): string {
  if (typeof window === 'undefined') {
    return `/communities/discussions/${discussionId}`
  }
  return `${window.location.origin}/communities/discussions/${discussionId}`
}
