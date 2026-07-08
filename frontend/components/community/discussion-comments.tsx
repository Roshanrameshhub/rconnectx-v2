'use client'

import { useState } from 'react'
import { MessageCircle, Send, Smile } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { MediaUpload, getUploadedUrls, type UploadedMedia } from '@/components/ui/media-upload'
import { ActionMenu } from '@/components/moderation/action-menu'
import { InlineContentEditor } from '@/components/content/inline-content-editor'
import { communitiesAPI } from '@/services/api'
import type { ApiDiscussionComment } from '@/lib/types/api'
import {
  useCommentOnDiscussion,
  useDeleteDiscussionComment,
  useDiscussionComments,
  useReplyToDiscussionComment,
  useUpdateDiscussionComment,
} from '@/lib/hooks/api/use-communities'
import { formatTimeAgo, getInitials } from '@/lib/utils/format'
import { getMediaUrl } from '@/lib/config/api'
import { getDiscussionCommentLink } from '@/lib/content-links'
import { UserNameWithBadge } from '@/components/social/verified-badge'
import { LinkifiedText } from '@/components/content/linkified-text'
import { useAuthStore } from '@/lib/store'
import { COMMUNITY_CARD, COMMUNITY_SECTION_TITLE } from '@/lib/community/layout'

interface DiscussionCommentsProps {
  discussionId: string
}

const EMOJI_QUICK = ['👍', '❤️', '🔥', '😂', '🎉', '💡']

function renderContent(content: string) {
  const parts = content.split(/(!\[.*?\]\(.*?\))/g)
  return (
    <div className="space-y-2 text-sm text-foreground">
      {parts.map((part, i) => {
        const imgMatch = part.match(/^!\[.*?\]\((.*?)\)$/)
        if (imgMatch) {
          return (
            <img
              key={i}
              src={getMediaUrl(imgMatch[1])}
              alt="Comment attachment"
              className="max-h-64 rounded-lg border border-border/50 object-contain"
            />
          )
        }
        if (!part.trim()) return null
        return (
          <p key={i} className="whitespace-pre-wrap">
            <LinkifiedText text={part} />
          </p>
        )
      })}
    </div>
  )
}

function buildCommentBody(text: string, imageUrls: string[]): string {
  const trimmed = text.trim()
  const images = imageUrls.map((url) => `![image](${url})`).join('\n')
  if (trimmed && images) return `${trimmed}\n${images}`
  return trimmed || images
}

interface DiscussionCommentItemProps {
  comment: ApiDiscussionComment
  discussionId: string
  depth?: number
  onReply?: (commentId: string) => void
  replyOpen?: boolean
  replyText?: string
  onReplyTextChange?: (value: string) => void
  onSubmitReply?: () => void
  replyPending?: boolean
  onLoadReplies?: () => void
  replies?: ApiDiscussionComment[]
  expandedReplies?: boolean
  loadingReplies?: boolean
}

function DiscussionCommentItem({
  comment,
  discussionId,
  depth = 0,
  onReply,
  replyOpen,
  replyText,
  onReplyTextChange,
  onSubmitReply,
  replyPending,
  onLoadReplies,
  replies,
  expandedReplies,
  loadingReplies,
}: DiscussionCommentItemProps) {
  const currentUser = useAuthStore((s) => s.user)
  const updateMutation = useUpdateDiscussionComment(discussionId)
  const deleteMutation = useDeleteDiscussionComment(discussionId)
  const [editing, setEditing] = useState(false)

  const isOwner = Boolean(currentUser?.id && comment.author?.id && currentUser.id === comment.author.id)
  const isReply = depth > 0

  const handleSaveEdit = async (content: string) => {
    try {
      await updateMutation.mutateAsync({ commentId: comment.id, content })
      setEditing(false)
      toast.success('Comment updated')
    } catch {
      toast.error('Could not update comment')
    }
  }

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(comment.id)
    toast.success('Comment deleted')
  }

  return (
    <div
      id={`comment-${comment.id}`}
      className={`rounded-xl border border-border/40 bg-background/40 p-4 ${
        comment.id.startsWith('temp-') ? 'opacity-70' : ''
      } ${depth > 0 ? 'ml-6 mt-3 border-l-2 border-primary/20 pl-4' : ''}`}
    >
      <div className="flex gap-3">
        <Avatar className={`${depth > 0 ? 'h-6 w-6' : 'h-8 w-8'} shrink-0`}>
          <AvatarImage src={getMediaUrl(comment.author.avatar)} />
          <AvatarFallback className="bg-primary/20 text-xs text-primary">
            {getInitials(comment.author.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <UserNameWithBadge
                name={comment.author.name}
                role={comment.author.role}
                verified={comment.author.is_verified}
                className="text-sm font-medium"
              />
              <span className="text-xs text-muted-foreground">{formatTimeAgo(comment.created_at)}</span>
            </div>
            <ActionMenu
              isOwner={isOwner}
              reportType="discussion_comment"
              contentId={comment.id}
              copyLink={getDiscussionCommentLink(discussionId, comment.id)}
              onEdit={isOwner ? () => setEditing(true) : undefined}
              onDelete={isOwner ? handleDelete : undefined}
              className="h-7 w-7 shrink-0"
            />
          </div>

          <div className="mt-1.5">
            {editing ? (
              <InlineContentEditor
                initialContent={comment.content}
                saving={updateMutation.isPending}
                onCancel={() => setEditing(false)}
                onSave={handleSaveEdit}
              />
            ) : (
              renderContent(comment.content)
            )}
          </div>

          {!editing && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {!isReply && onReply && (
                <button
                  type="button"
                  onClick={() => onReply(comment.id)}
                  className="text-xs text-muted-foreground hover:text-primary"
                >
                  Reply
                </button>
              )}
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-primary"
                onClick={() => toast.success('Reaction added')}
              >
                <Smile className="mr-1 inline h-3 w-3" />
                Like
              </button>
              {!isReply && (comment.replies_count ?? 0) > 0 && !expandedReplies && onLoadReplies && (
                <button
                  type="button"
                  onClick={onLoadReplies}
                  disabled={loadingReplies}
                  className="text-xs text-primary hover:underline disabled:opacity-60"
                >
                  {loadingReplies ? 'Loading...' : `View ${comment.replies_count} replies`}
                </button>
              )}
            </div>
          )}

          {!isReply && replyOpen && onReplyTextChange && onSubmitReply && (
            <div className="mt-3 flex gap-2">
              <Input
                placeholder="Write a reply..."
                value={replyText ?? ''}
                onChange={(e) => onReplyTextChange(e.target.value)}
                className="h-9 bg-secondary/30 text-sm"
              />
              <Button
                size="sm"
                onClick={onSubmitReply}
                disabled={replyPending || !replyText?.trim()}
              >
                Reply
              </Button>
            </div>
          )}

          {!isReply &&
            expandedReplies &&
            replies?.map((reply) => (
              <DiscussionCommentItem
                key={reply.id}
                comment={reply}
                discussionId={discussionId}
                depth={1}
              />
            ))}
        </div>
      </div>
    </div>
  )
}

export function DiscussionComments({ discussionId }: DiscussionCommentsProps) {
  const currentUser = useAuthStore((s) => s.user)
  const [sort, setSort] = useState<'recent' | 'top' | 'oldest'>('recent')
  const querySort = sort === 'oldest' ? 'recent' : sort
  const { data: comments = [], isLoading, refetch } = useDiscussionComments(discussionId, querySort)
  const commentMutation = useCommentOnDiscussion(discussionId)
  const replyMutation = useReplyToDiscussionComment(discussionId)
  const [newComment, setNewComment] = useState('')
  const [commentImages, setCommentImages] = useState<UploadedMedia[]>([])
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replies, setReplies] = useState<Record<string, ApiDiscussionComment[]>>({})
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({})
  const [loadingReplies, setLoadingReplies] = useState<Record<string, boolean>>({})

  const uploadsPending = commentImages.some((i) => i.status === 'uploading' || i.status === 'pending')
  const uploadedUrls = getUploadedUrls(commentImages)
  const canSubmit = (newComment.trim() || uploadedUrls.length > 0) && !uploadsPending

  const sortedComments = [...comments].sort((a, b) => {
    if (sort === 'oldest') {
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    }
    if (sort === 'top') {
      return (b.replies_count ?? 0) - (a.replies_count ?? 0)
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  })

  const loadReplies = async (commentId: string) => {
    setLoadingReplies((prev) => ({ ...prev, [commentId]: true }))
    try {
      const { data } = await communitiesAPI.getDiscussionCommentReplies(commentId)
      setReplies((prev) => ({ ...prev, [commentId]: data.replies || [] }))
      setExpandedReplies((prev) => ({ ...prev, [commentId]: true }))
    } catch {
      toast.error('Could not load replies')
    } finally {
      setLoadingReplies((prev) => ({ ...prev, [commentId]: false }))
    }
  }

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    const body = buildCommentBody(newComment, uploadedUrls)
    try {
      await commentMutation.mutateAsync(body)
      setNewComment('')
      setCommentImages([])
      refetch()
      toast.success('Comment added')
    } catch {
      toast.error('Failed to add comment')
    }
  }

  const handleSubmitReply = async (commentId: string) => {
    if (!replyText.trim()) return
    const content = replyText.trim()
    setReplyText('')
    setReplyTo(null)
    try {
      await replyMutation.mutateAsync({ commentId, content })
      await loadReplies(commentId)
      refetch()
      toast.success('Reply added')
    } catch {
      toast.error('Failed to add reply')
    }
  }

  const appendEmoji = (emoji: string) => setNewComment((v) => v + emoji)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className={COMMUNITY_SECTION_TITLE}>Comments</h2>
        <div className="flex gap-1">
          {(['recent', 'top', 'oldest'] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={sort === s ? 'default' : 'ghost'}
              className="h-7 text-xs capitalize"
              onClick={() => setSort(s)}
            >
              {s === 'recent' ? 'Newest' : s}
            </Button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmitComment} className={`${COMMUNITY_CARD} space-y-3 p-4`}>
        <div className="flex gap-3">
          <Avatar className="h-9 w-9 shrink-0">
            <AvatarImage src={getMediaUrl(currentUser?.avatar)} />
            <AvatarFallback className="bg-primary/15 text-xs text-primary">
              {getInitials(currentUser?.name ?? 'You')}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 space-y-2">
            <Input
              placeholder="Add a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="h-10 bg-secondary/30"
            />
            {commentImages.length > 0 && (
              <MediaUpload
                variant="inline"
                value={commentImages}
                onChange={setCommentImages}
                maxFiles={3}
                hideButton
                disabled={commentMutation.isPending}
                className="block w-full"
              />
            )}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-0.5">
                {EMOJI_QUICK.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="rounded p-1.5 text-sm hover:bg-secondary/60"
                    onClick={() => appendEmoji(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
                {commentImages.length === 0 && (
                  <MediaUpload
                    variant="inline"
                    value={commentImages}
                    onChange={setCommentImages}
                    maxFiles={3}
                    disabled={commentMutation.isPending}
                  />
                )}
              </div>
              <Button type="submit" size="sm" disabled={commentMutation.isPending || !canSubmit}>
                <Send className="mr-1.5 h-3.5 w-3.5" />
                Send
              </Button>
            </div>
          </div>
        </div>
      </form>

      {isLoading && <CardSkeleton count={3} />}

      {!isLoading && sortedComments.length === 0 && (
        <EmptyState
          icon={MessageCircle}
          title="No comments yet"
          description="Be the first to share your thoughts on this discussion."
        />
      )}

      {!isLoading &&
        sortedComments.map((comment) => (
          <DiscussionCommentItem
            key={comment.id}
            comment={comment}
            discussionId={discussionId}
            onReply={(id) => setReplyTo(replyTo === id ? null : id)}
            replyOpen={replyTo === comment.id}
            replyText={replyText}
            onReplyTextChange={setReplyText}
            onSubmitReply={() => void handleSubmitReply(comment.id)}
            replyPending={replyMutation.isPending}
            onLoadReplies={() => void loadReplies(comment.id)}
            replies={replies[comment.id]}
            expandedReplies={expandedReplies[comment.id]}
            loadingReplies={loadingReplies[comment.id]}
          />
        ))}
    </div>
  )
}
