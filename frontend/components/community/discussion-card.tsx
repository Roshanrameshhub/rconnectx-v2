'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  Bookmark,
  BookmarkCheck,
  ChevronUp,
  Eye,
  Flag,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Share2,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ReportModal } from '@/components/moderation/report-modal'
import { UserNameWithBadge } from '@/components/social/verified-badge'
import { highlightSearchText } from '@/components/community/community-search'
import { COMMUNITY_CARD, COMMUNITY_CARD_TITLE, COMMUNITY_META } from '@/lib/community/layout'
import { copyDiscussionLink } from '@/lib/community/share-discussion'
import type { ApiDiscussion } from '@/lib/types/api'
import { formatTimeAgo, getInitials } from '@/lib/utils/format'
import { getMediaUrl } from '@/lib/config/api'

const BOOKMARK_KEY = 'rconnectx_saved_discussions'

function readIds(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || '[]') as string[])
  } catch {
    return new Set()
  }
}

function toggleId(key: string, id: string): boolean {
  const ids = readIds(key)
  const added = !ids.has(id)
  if (added) ids.add(id)
  else ids.delete(id)
  localStorage.setItem(key, JSON.stringify([...ids]))
  return added
}

export interface DiscussionView extends ApiDiscussion {
  category: string
  hot: boolean
  solved?: boolean
}

interface DiscussionCardProps {
  discussion: DiscussionView
  index?: number
  searchQuery?: string
  onLike: (id: string) => void
  onShare: (discussion: DiscussionView) => void
  likePending?: boolean
}

export function DiscussionCard({
  discussion,
  index = 0,
  searchQuery = '',
  onLike,
  onShare,
  likePending = false,
}: DiscussionCardProps) {
  const [bookmarked, setBookmarked] = useState(() => readIds(BOOKMARK_KEY).has(discussion.id))
  const [reportOpen, setReportOpen] = useState(false)

  const detailHref = `/communities/discussions/${discussion.id}`
  const liked = Boolean(discussion.liked)
  const likesCount = discussion.likes_count ?? 0

  const handleLike = () => onLike(discussion.id)
  const handleShare = () => onShare(discussion)

  const toggleBookmark = () => {
    const added = toggleId(BOOKMARK_KEY, discussion.id)
    setBookmarked(added)
    toast.success(added ? 'Discussion saved' : 'Removed from saved')
  }

  return (
    <>
      <motion.article
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.03 }}
        className={`group ${COMMUNITY_CARD} hover:border-primary/25 hover:shadow-md`}
      >
        <div className="flex gap-4">
          <div className="flex flex-col items-center gap-1 pt-1">
            <button
              type="button"
              onClick={handleLike}
              disabled={likePending}
              aria-label={liked ? 'Unlike discussion' : 'Like discussion'}
              className={`rounded-lg p-1.5 transition-colors hover:bg-primary/10 disabled:opacity-60 ${
                liked ? 'text-primary' : 'text-muted-foreground hover:text-primary'
              }`}
            >
              <ChevronUp className={`h-5 w-5 ${liked ? 'fill-current' : ''}`} />
            </button>
            <span className="text-sm font-semibold">{likesCount}</span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Avatar className="h-7 w-7">
                <AvatarImage src={getMediaUrl(discussion.author.avatar)} />
                <AvatarFallback className="bg-primary/15 text-xs text-primary">
                  {getInitials(discussion.author.name)}
                </AvatarFallback>
              </Avatar>
              <UserNameWithBadge
                name={discussion.author.name}
                role={discussion.author.role}
                verified={discussion.author.is_verified}
                className="text-sm font-medium"
              />
              <span className={COMMUNITY_META}>· {formatTimeAgo(discussion.created_at)}</span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {discussion.category}
              </span>
              {discussion.is_pinned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              )}
            </div>

            <Link href={detailHref} className="block">
              <h3 className={`${COMMUNITY_CARD_TITLE} mb-2 transition-colors group-hover:text-primary`}>
                {highlightSearchText(discussion.title, searchQuery)}
              </h3>
              <p className={`${COMMUNITY_META} mb-4 line-clamp-2`}>
                {highlightSearchText(discussion.content, searchQuery)}
              </p>
            </Link>

            <div className="mb-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="h-4 w-4" />
                {discussion.comments_count ?? 0}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-4 w-4" />
                {discussion.views_count ?? 0}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Share2 className="h-4 w-4" />
                {discussion.shares_count ?? 0}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 border-t border-border/40 pt-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-xs"
                onClick={handleLike}
                disabled={likePending}
              >
                <ChevronUp className="mr-1.5 h-3.5 w-3.5" />
                {liked ? 'Liked' : 'Like'}
              </Button>
              <Button variant="ghost" size="sm" className="h-8 text-xs" asChild>
                <Link href={`${detailHref}#comments`}>
                  <MessageCircle className="mr-1.5 h-3.5 w-3.5" />
                  Comment
                </Link>
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={handleShare}>
                <Share2 className="mr-1.5 h-3.5 w-3.5" />
                Share
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={toggleBookmark}>
                {bookmarked ? (
                  <BookmarkCheck className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => void copyDiscussionLink(discussion.id)}>
                    Copy link
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setReportOpen(true)}>
                    <Flag className="mr-2 h-3.5 w-3.5" /> Report
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </motion.article>

      <ReportModal
        open={reportOpen}
        onOpenChange={setReportOpen}
        reportType="post"
        contentId={discussion.id}
        title="Report Discussion"
      />
    </>
  )
}
