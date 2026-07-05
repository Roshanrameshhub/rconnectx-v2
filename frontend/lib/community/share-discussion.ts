import { toast } from 'sonner'
import { getDiscussionUrl } from '@/lib/community/discussion-styles'

export type ShareResult = 'shared' | 'copied' | 'cancelled'

export async function shareDiscussionLink(
  discussionId: string,
  options?: {
    title?: string
    recordShare?: () => Promise<unknown>
  }
): Promise<ShareResult> {
  const url = getDiscussionUrl(discussionId)
  const title = options?.title

  try {
    if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ title, url })
      await options?.recordShare?.()
      toast.success('Discussion shared')
      return 'shared'
    }

    await navigator.clipboard.writeText(url)
    await options?.recordShare?.()
    toast.success('Link copied to clipboard')
    return 'copied'
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      return 'cancelled'
    }

    try {
      await navigator.clipboard.writeText(url)
      await options?.recordShare?.()
      toast.success('Link copied to clipboard')
      return 'copied'
    } catch {
      toast.error('Could not share discussion')
      throw err
    }
  }
}

export async function copyDiscussionLink(discussionId: string): Promise<void> {
  await navigator.clipboard.writeText(getDiscussionUrl(discussionId))
  toast.success('Link copied to clipboard')
}
