'use client'

import Link from 'next/link'
import { ChevronUp, Copy, Eye, MessageCircle, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface DiscussionActionBarProps {
  discussionId: string
  liked?: boolean
  likesCount?: number
  commentsCount?: number
  viewsCount?: number
  sharesCount?: number
  onLike?: () => void
  onShare?: () => void
  onCopyLink?: () => void
  likePending?: boolean
  sharePending?: boolean
  className?: string
  showCopyLink?: boolean
}

export function DiscussionActionBar({
  discussionId,
  liked = false,
  likesCount = 0,
  commentsCount = 0,
  viewsCount = 0,
  sharesCount = 0,
  onLike,
  onShare,
  onCopyLink,
  likePending = false,
  sharePending = false,
  className,
  showCopyLink = false,
}: DiscussionActionBarProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-4 text-sm text-muted-foreground', className)}>
      <button
        type="button"
        onClick={onLike}
        disabled={likePending || !onLike}
        className={cn(
          'inline-flex items-center gap-1.5 transition-colors disabled:opacity-60',
          liked ? 'text-primary' : 'hover:text-primary'
        )}
      >
        <ChevronUp className={cn('h-4 w-4', liked && 'fill-current')} />
        {likesCount}
      </button>

      <Link
        href={`/communities/discussions/${discussionId}#comments`}
        className="inline-flex items-center gap-1.5 transition-colors hover:text-primary"
      >
        <MessageCircle className="h-4 w-4" />
        {commentsCount}
      </Link>

      <span className="inline-flex items-center gap-1.5">
        <Eye className="h-4 w-4" />
        {viewsCount}
      </span>

      <button
        type="button"
        onClick={onShare}
        disabled={sharePending || !onShare}
        className="inline-flex items-center gap-1.5 transition-colors hover:text-primary disabled:opacity-60"
      >
        <Share2 className="h-4 w-4" />
        {sharesCount > 0 ? sharesCount : 'Share'}
      </button>

      {showCopyLink && onCopyLink && (
        <Button type="button" variant="ghost" size="sm" className="h-8 px-2" onClick={onCopyLink}>
          <Copy className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  )
}
