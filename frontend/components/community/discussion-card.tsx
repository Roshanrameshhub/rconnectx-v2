'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Bookmark,
  BookmarkCheck,
  ChevronUp,
  Eye,
  MessageCircle,
  Pin,
  Share2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ActionMenu } from '@/components/moderation/action-menu'
import { UserNameWithBadge } from '@/components/social/verified-badge'
import { highlightSearchText } from '@/components/community/community-search'
import { COMMUNITY_CARD, COMMUNITY_CARD_TITLE, COMMUNITY_META } from '@/lib/community/layout'
import { getDiscussionLink } from '@/lib/content-links'
import { useAuthStore } from '@/lib/store'
import { useDeleteDiscussion, useUpdateDiscussion } from '@/lib/hooks/api/use-communities'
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
  const router = useRouter()
  const currentUser = useAuthStore((s) => s.user)
  const updateDiscussion = useUpdateDiscussion()
  const deleteDiscussion = useDeleteDiscussion()
  const [bookmarked, setBookmarked] = useState(() => readIds(BOOKMARK_KEY).has(discussion.id))
  const [editOpen, setEditOpen] = useState(false)
  const [editTitle, setEditTitle] = useState(discussion.title)
  const [editContent, setEditContent] = useState(discussion.content)

  const detailHref = `/communities/discussions/${discussion.id}`
  const liked = Boolean(discussion.liked)
  const likesCount = discussion.likes_count ?? 0
  const isOwner = currentUser?.id === discussion.author?.id

  const handleLike = () => onLike(discussion.id)
  const handleShare = () => onShare(discussion)

  const toggleBookmark = () => {
    const added = toggleId(BOOKMARK_KEY, discussion.id)
    setBookmarked(added)
    toast.success(added ? 'Discussion saved' : 'Removed from saved')
  }

  const handleSaveEdit = async () => {
    if (!editTitle.trim() || !editContent.trim()) return
    try {
      await updateDiscussion.mutateAsync({
        discussionId: discussion.id,
        data: { title: editTitle.trim(), content: editContent.trim() },
      })
      setEditOpen(false)
      toast.success('Discussion updated')
    } catch {
      toast.error('Could not update discussion')
    }
  }

  const handleDelete = async () => {
    try {
      await deleteDiscussion.mutateAsync(discussion.id)
      toast.success('Discussion deleted')
      router.refresh()
    } catch {
      toast.error('Could not delete discussion')
      throw new Error('delete failed')
    }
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
              <ActionMenu
                isOwner={isOwner}
                reportType="discussion"
                contentId={discussion.id}
                copyLink={getDiscussionLink(discussion.id)}
                onEdit={isOwner ? () => setEditOpen(true) : undefined}
                onDelete={isOwner ? handleDelete : undefined}
                className="h-8 w-8"
              />
            </div>
          </div>
        </div>
      </motion.article>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit discussion</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Title" />
            <Textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              rows={6}
              placeholder="Content"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleSaveEdit()} disabled={updateDiscussion.isPending}>
              {updateDiscussion.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
