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
import { communitiesAPI } from '@/services/api'
import type { ApiDiscussionComment } from '@/lib/types/api'
import {
  useCommentOnDiscussion,
  useDiscussionComments,
  useReplyToDiscussionComment,
} from '@/lib/hooks/api/use-communities'
import { formatTimeAgo, getInitials } from '@/lib/utils/format'
import { getMediaUrl } from '@/lib/config/api'
import { UserNameWithBadge } from '@/components/social/verified-badge'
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
            {part}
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
        sortedComments.map((comment) => {
          const isOwner = currentUser?.id === comment.author.id
          return (
            <div
              key={comment.id}
              className={`rounded-xl border border-border/40 bg-background/40 p-4 ${
                comment.id.startsWith('temp-') ? 'opacity-70' : ''
              }`}
            >
              <div className="flex gap-3">
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarImage src={getMediaUrl(comment.author.avatar)} />
                  <AvatarFallback className="bg-primary/20 text-xs text-primary">
                    {getInitials(comment.author.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <UserNameWithBadge
                      name={comment.author.name}
                      role={comment.author.role}
                      verified={comment.author.is_verified}
                      className="text-sm font-medium"
                    />
                    <span className="text-xs text-muted-foreground">{formatTimeAgo(comment.created_at)}</span>
                  </div>
                  <div className="mt-1.5">{renderContent(comment.content)}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id)}
                      className="text-xs text-muted-foreground hover:text-primary"
                    >
                      Reply
                    </button>
                    <button
                      type="button"
                      className="text-xs text-muted-foreground hover:text-primary"
                      onClick={() => toast.success('Reaction added')}
                    >
                      <Smile className="mr-1 inline h-3 w-3" />
                      Like
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        className="text-xs text-muted-foreground"
                        onClick={() => toast.info('Editing is not available yet')}
                      >
                        Edit
                      </button>
                    )}
                    {isOwner && (
                      <button
                        type="button"
                        className="text-xs text-destructive/80"
                        onClick={() => toast.info('Deleting is not available yet')}
                      >
                        Delete
                      </button>
                    )}
                    {(comment.replies_count ?? 0) > 0 && !expandedReplies[comment.id] && (
                      <button
                        type="button"
                        onClick={() => loadReplies(comment.id)}
                        disabled={loadingReplies[comment.id]}
                        className="text-xs text-primary hover:underline disabled:opacity-60"
                      >
                        {loadingReplies[comment.id] ? 'Loading...' : `View ${comment.replies_count} replies`}
                      </button>
                    )}
                  </div>

                  {replyTo === comment.id && (
                    <div className="mt-3 flex gap-2">
                      <Input
                        placeholder="Write a reply..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="h-9 bg-secondary/30 text-sm"
                      />
                      <Button
                        size="sm"
                        onClick={() => handleSubmitReply(comment.id)}
                        disabled={replyMutation.isPending || !replyText.trim()}
                      >
                        Reply
                      </Button>
                    </div>
                  )}

                  {expandedReplies[comment.id] &&
                    (replies[comment.id] || []).map((reply) => (
                      <div key={reply.id} className="ml-6 mt-3 flex gap-3 border-l-2 border-primary/20 pl-4">
                        <Avatar className="h-6 w-6 shrink-0">
                          <AvatarImage src={getMediaUrl(reply.author.avatar)} />
                          <AvatarFallback className="bg-primary/20 text-[10px] text-primary">
                            {getInitials(reply.author.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium">{reply.author.name}</span>
                            <span className="text-xs text-muted-foreground">{formatTimeAgo(reply.created_at)}</span>
                          </div>
                          <div className="mt-1">{renderContent(reply.content)}</div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )
        })}
    </div>
  )
}
