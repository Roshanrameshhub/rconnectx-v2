'use client'

import React, { useState, useEffect } from 'react'
import { MessageCircle, Heart } from 'lucide-react'
import { toast } from 'sonner'
import { commentsAPI, postsAPI, reactionsAPI } from '@/services/api'
import { ApiComment } from '@/lib/types/api'
import { useAuthStore } from '@/lib/store'
import { ActionMenu } from '@/components/moderation/action-menu'
import { InlineContentEditor } from '@/components/content/inline-content-editor'
import { getFeedCommentLink } from '@/lib/content-links'
import { UserNameWithBadge } from '@/components/social/verified-badge'
import { LinkifiedText } from '@/components/content/linkified-text'

interface CommentThreadProps {
  postId: string
}

function CommentItem({
  comment,
  postId,
  parentId,
  onDelete,
  onUpdate,
  depth = 0,
}: {
  comment: ApiComment
  postId: string
  parentId?: string
  onDelete: (commentId: string, parentId?: string) => void
  onUpdate: (commentId: string, updated: ApiComment, parentId?: string) => void
  depth?: number
}) {
  const { user } = useAuthStore()
  const [editing, setEditing] = useState(false)
  const isOwner = user?.id === comment.author?.id

  const handleSaveEdit = async (content: string) => {
    try {
      const response = await commentsAPI.editComment(comment.id, content)
      const updatedComment = response.data.comment
      onUpdate(comment.id, updatedComment, parentId)
      setEditing(false)
      toast.success('Comment updated')
    } catch {
      toast.error('Could not update comment')
    }
  }

  const handleDelete = async () => {
    try {
      await commentsAPI.deleteComment(comment.id)
      onDelete(comment.id, parentId)
      toast.success('Comment deleted')
    } catch {
      toast.error('Could not delete comment')
      throw new Error('delete failed')
    }
  }

  return (
    <div
      id={`comment-${comment.id}`}
      className={`${depth > 0 ? 'bg-white dark:bg-gray-900' : 'bg-gray-50 dark:bg-gray-800'} rounded-lg p-3`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {comment.author?.avatar && (
              <img
                src={comment.author.avatar}
                alt={comment.author.name}
                className="w-6 h-6 rounded-full"
              />
            )}
            <div>
              <UserNameWithBadge
                name={comment.author?.name || 'User'}
                verified={comment.author?.is_verified}
                role={comment.author?.role}
                badgeVariant="icon"
                nameClassName="font-medium text-sm"
              />
              <p className="text-xs text-gray-500">
                {new Date(comment.created_at).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="mt-2">
            {editing ? (
              <InlineContentEditor
                initialContent={comment.content}
                onCancel={() => setEditing(false)}
                onSave={handleSaveEdit}
              />
            ) : (
              <p className="text-sm whitespace-pre-wrap">
                <LinkifiedText text={comment.content} />
              </p>
            )}
          </div>
        </div>
        <ActionMenu
          isOwner={isOwner}
          reportType="comment"
          contentId={comment.id}
          copyLink={getFeedCommentLink(postId, comment.id)}
          onEdit={isOwner ? () => setEditing(true) : undefined}
          onDelete={isOwner ? handleDelete : undefined}
          className="h-7 w-7 shrink-0"
        />
      </div>
    </div>
  )
}

export function CommentThread({ postId }: CommentThreadProps) {
  const [comments, setComments] = useState<ApiComment[]>([])
  const [replies, setReplies] = useState<Record<string, ApiComment[]>>({})
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({})
  const [sortBy, setSortBy] = useState<'recent' | 'top'>('recent')

  useEffect(() => {
    const load = async () => {
      setIsLoading(true)
      try {
        const response = await commentsAPI.getComments(postId, sortBy)
        setComments(response.data.comments || [])
      } catch (error) {
        console.error('Failed to load comments:', error)
      } finally {
        setIsLoading(false)
      }
    }
    void load()
  }, [postId, sortBy])

  const loadReplies = async (commentId: string) => {
    try {
      const response = await commentsAPI.getReplies(commentId)
      setReplies((prev) => ({ ...prev, [commentId]: response.data.replies || [] }))
    } catch (error) {
      console.error('Failed to load replies:', error)
    }
  }

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return

    setIsLoading(true)
    try {
      const response = await postsAPI.commentOnPost(postId, newComment)
      const created = response.data.comment
      setComments((prev) => [created, ...prev])
      setNewComment('')
    } catch (error) {
      console.error('Failed to post comment:', error)
      toast.error('Failed to post comment')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteComment = (commentId: string, parentId?: string) => {
    if (parentId) {
      setReplies((prev) => ({
        ...prev,
        [parentId]: (prev[parentId] || []).filter((c) => c.id !== commentId),
      }))
    } else {
      setComments((prev) => prev.filter((c) => c.id !== commentId))
    }
  }

  const handleUpdateComment = (commentId: string, updated: ApiComment, parentId?: string) => {
    if (parentId) {
      setReplies((prev) => ({
        ...prev,
        [parentId]: (prev[parentId] || []).map((c) => (c.id === commentId ? updated : c)),
      }))
    } else {
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)))
    }
  }

  const handleReply = async (commentId: string) => {
    const text = replyDrafts[commentId]?.trim()
    if (!text) return
    try {
      const response = await commentsAPI.replyToComment(commentId, text)
      const newReply = response.data.reply
      setReplies((prev) => ({ ...prev, [commentId]: [...(prev[commentId] || []), newReply] }))
      setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }))
      toast.success('Reply added')
    } catch (error) {
      console.error('Failed to reply:', error)
      toast.error('Failed to reply')
    }
  }

  const toggleReplies = async (commentId: string) => {
    const next = !expandedReplies[commentId]
    setExpandedReplies((prev) => ({ ...prev, [commentId]: next }))
    if (next && !replies[commentId]) {
      await loadReplies(commentId)
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmitComment} className="space-y-2">
        <textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment..."
          className="w-full p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm resize-none"
          rows={2}
        />
        <div className="flex items-center justify-between">
          <div className="flex gap-2 text-xs">
            <button type="button" onClick={() => setSortBy('top')} className={sortBy === 'top' ? 'font-semibold' : ''}>Top</button>
            <button type="button" onClick={() => setSortBy('recent')} className={sortBy === 'recent' ? 'font-semibold' : ''}>Recent</button>
          </div>
          <button
            type="submit"
            disabled={isLoading || !newComment.trim()}
            className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            Comment
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {comments.map((comment) => (
          <div key={comment.id} className="space-y-3">
            <CommentItem
              comment={comment}
              postId={postId}
              onDelete={handleDeleteComment}
              onUpdate={handleUpdateComment}
            />

            <div className="flex gap-4 mt-2 text-xs text-gray-600 dark:text-gray-400 px-3">
              <button
                className="hover:text-blue-600 flex items-center gap-1"
                onClick={() => void reactionsAPI.reactToComment(comment.id, 'like')}
              >
                <Heart size={12} />
                Like ({comment.reactions_count || 0})
              </button>
              <button className="hover:text-blue-600" onClick={() => void toggleReplies(comment.id)}>
                <MessageCircle size={12} className="inline mr-1" />
                {(expandedReplies[comment.id] ? 'Hide' : 'Show')} replies ({comment.replies_count || 0})
              </button>
              <button
                className="hover:text-blue-600"
                onClick={() =>
                  setReplyDrafts((prev) => ({
                    ...prev,
                    [comment.id]: prev[comment.id] ?? `@${comment.author?.name ?? 'User'} `,
                  }))
                }
              >
                Reply
              </button>
            </div>

            {expandedReplies[comment.id] && (
              <div className="space-y-3 ml-4 border-l border-gray-200 dark:border-gray-700 pl-4">
                {(replies[comment.id] || []).map((reply) => (
                  <CommentItem
                    key={reply.id}
                    comment={reply}
                    postId={postId}
                    parentId={comment.id}
                    onDelete={handleDeleteComment}
                    onUpdate={handleUpdateComment}
                    depth={1}
                  />
                ))}
              </div>
            )}

            {replyDrafts[comment.id] !== undefined && (
              <div className="flex gap-2 ml-4 pl-4">
                <input
                  value={replyDrafts[comment.id]}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({ ...prev, [comment.id]: e.target.value }))
                  }
                  placeholder="Write a reply..."
                  className="flex-1 p-2 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm"
                />
                <button
                  onClick={() => void handleReply(comment.id)}
                  disabled={!replyDrafts[comment.id]?.trim()}
                  className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  Reply
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
