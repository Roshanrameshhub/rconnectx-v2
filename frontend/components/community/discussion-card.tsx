'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  Bookmark,
  BookmarkCheck,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  Flag,
  Flame,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Radio,
  Share2,
  Users,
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
import { DISCUSSION_CARD_CLASS } from '@/lib/community/discussion-styles'
import { copyDiscussionLink } from '@/lib/community/share-discussion'
import type { ApiDiscussion } from '@/lib/types/api'
import { formatTimeAgo, getInitials } from '@/lib/utils/format'
import { getMediaUrl } from '@/lib/config/api'

const BOOKMARK_KEY = 'rconnectx_saved_discussions'
const FOLLOW_KEY = 'rconnectx_followed_discussions'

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
  variant?: 'feed' | 'compact'
  onLike: (id: string) => void
  onShare: (discussion: DiscussionView) => void
  likePending?: boolean
}

const REACTIONS = ['👍', '🔥', '💡', '🚀', '❤️']

export function DiscussionCard({
  discussion,
  index = 0,
  searchQuery = '',
  variant = 'feed',
  onLike,
  onShare,
  likePending = false,
}: DiscussionCardProps) {
  const [bookmarked, setBookmarked] = useState(() => readIds(BOOKMARK_KEY).has(discussion.id))
  const [following, setFollowing] = useState(() => readIds(FOLLOW_KEY).has(discussion.id))
  const [reaction, setReaction] = useState<string | null>(null)
  const [showReactions, setShowReactions] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  const handleLike = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    onLike(discussion.id)
  }

  const handleShare = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    onShare(discussion)
  }

  const copyLink = async (event?: React.MouseEvent) => {
    event?.preventDefault()
    event?.stopPropagation()
    await copyDiscussionLink(discussion.id)
  }

  const toggleBookmark = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const added = toggleId(BOOKMARK_KEY, discussion.id)
    setBookmarked(added)
    toast.success(added ? 'Discussion saved' : 'Removed from saved')
  }

  const toggleFollow = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const added = toggleId(FOLLOW_KEY, discussion.id)
    setFollowing(added)
    toast.success(added ? 'Following discussion' : 'Unfollowed discussion')
  }

  const liveParticipants = Math.max(1, Math.min(12, Math.floor((discussion.views_count ?? 0) / 8) + 1))

  const liked = Boolean(discussion.liked)
  const likesCount = discussion.likes_count ?? 0
  const detailHref = `/communities/discussions/${discussion.id}`

  if (variant === 'compact') {
    return (
      <article className={`${DISCUSSION_CARD_CLASS} p-4`}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {discussion.is_pinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
              <Pin className="h-3 w-3" /> Pinned
            </span>
          )}
        </div>

        <Link href={detailHref} className="block">
          <h3 className="font-semibold text-foreground transition-colors hover:text-primary">{discussion.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{discussion.content}</p>
        </Link>

        <p className="mt-2 text-sm text-muted-foreground">
          {discussion.author?.name} · {formatTimeAgo(discussion.created_at)}
        </p>

        <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
          <button
            type="button"
            onClick={handleLike}
            disabled={likePending}
            className={`flex items-center gap-1 transition-colors ${liked ? 'text-primary' : 'hover:text-primary'}`}
          >
            <ChevronUp className="h-4 w-4" />
            {likesCount}
          </button>
          <Link href={`${detailHref}#comments`} className="flex items-center gap-1 hover:text-primary">
            <MessageCircle className="h-4 w-4" />
            {discussion.comments_count ?? 0}
          </Link>
          <span className="flex items-center gap-1">
            <Eye className="h-4 w-4" />
            {discussion.views_count ?? 0}
          </span>
          <button type="button" onClick={handleShare} className="flex items-center gap-1 hover:text-primary">
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </article>
    )
  }

  return (
    <>
      <motion.article
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: index * 0.04 }}
        whileHover={{ y: -3, scale: 1.005 }}
        className={`group relative overflow-hidden ${DISCUSSION_CARD_CLASS} p-5`}
      >
        <div className="flex gap-4">
          <div className="flex flex-col items-center gap-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={handleLike}
              disabled={likePending}
              className={`rounded-lg p-1.5 transition-colors hover:bg-primary/10 ${
                liked ? 'text-primary' : 'text-muted-foreground hover:text-primary'
              }`}
            >
              <ChevronUp className="h-5 w-5" />
            </motion.button>
            <span className="text-sm font-semibold">{likesCount}</span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {discussion.is_pinned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              )}
              {discussion.hot && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-medium text-orange-500">
                  <Flame className="h-3 w-3" /> Hot
                </span>
              )}
              {discussion.solved && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                  Solved
                </span>
              )}
              <span className="rounded-full bg-secondary/60 px-2 py-0.5 text-[10px] text-muted-foreground">
                {discussion.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-600">
                <Radio className="h-3 w-3 animate-pulse" />
                {liveParticipants} live
              </span>
            </div>

            <Link href={detailHref}>
              <h3 className="mb-2 text-lg font-semibold text-foreground transition-colors group-hover:text-primary">
                {highlightSearchText(discussion.title, searchQuery)}
              </h3>
              <p className="mb-3 line-clamp-2 text-sm text-muted-foreground">
                {highlightSearchText(discussion.content, searchQuery)}
              </p>
            </Link>

            <div className="mb-3 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Avatar className="h-7 w-7">
                  <AvatarImage src={getMediaUrl(discussion.author.avatar)} />
                  <AvatarFallback className="bg-primary/15 text-primary text-xs">
                    {getInitials(discussion.author.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="text-xs text-muted-foreground">
                  <UserNameWithBadge
                    name={discussion.author.name}
                    role={discussion.author.role}
                    verified={discussion.author.is_verified}
                    className="text-xs font-medium text-foreground"
                  />
                  <span className="ml-1">· {formatTimeAgo(discussion.created_at)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <Link href={`${detailHref}#comments`} className="inline-flex items-center gap-1 hover:text-primary">
                  <MessageCircle className="h-3.5 w-3.5" />
                  {discussion.comments_count ?? 0}
                </Link>
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" />
                  {discussion.views_count ?? 0}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {discussion.shares_count ?? 0} shares
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <div
                  className="relative"
                  onMouseEnter={() => setShowReactions(true)}
                  onMouseLeave={() => setShowReactions(false)}
                >
                  <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" type="button">
                    {reaction ?? <Heart className="h-3.5 w-3.5" />}
                  </Button>
                  {showReactions && (
                    <div className="absolute bottom-full right-0 z-10 mb-1 flex gap-1 rounded-full border border-border/50 bg-background/95 px-2 py-1 shadow-lg backdrop-blur-xl">
                      {REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          className="text-sm transition-transform hover:scale-125"
                          onClick={(event) => {
                            event.stopPropagation()
                            setReaction(emoji)
                            toast.success('Reaction added')
                          }}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <Button variant="ghost" size="sm" className="h-8 px-2" type="button" onClick={handleShare}>
                  <Share2 className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="sm" className="h-8 px-2" type="button" onClick={toggleBookmark}>
                  {bookmarked ? (
                    <BookmarkCheck className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" />
                  )}
                </Button>
                <Button variant="ghost" size="sm" className="h-8 px-2" type="button" onClick={toggleFollow}>
                  <Users className={`h-3.5 w-3.5 ${following ? 'text-primary' : ''}`} />
                </Button>
                <Button variant="ghost" size="sm" className="h-8 px-2" type="button" onClick={copyLink}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0" type="button">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setReportOpen(true)}>
                      <Flag className="mr-2 h-3.5 w-3.5" /> Report
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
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

export function CommunityCategoryButton({
  name,
  count,
  icon: Icon,
  selected,
  communityId,
  onSelect,
}: {
  name: string
  count: number
  icon: React.ComponentType<{ className?: string }>
  selected: boolean
  communityId?: string
  onSelect: () => void
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onSelect}
        className={`flex flex-1 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all ${
          selected
            ? 'bg-primary/10 text-primary'
            : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
        }`}
      >
        <Icon className="h-4 w-4" />
        <span className="flex-1 text-left">{name}</span>
        <span className="text-xs">{count}</span>
      </button>
      {communityId && (
        <Link
          href={`/communities/${communityId}`}
          className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
          title={`Open ${name}`}
          aria-label={`Open ${name} community page`}
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  )
}
