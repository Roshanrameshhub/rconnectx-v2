'use client'

import { useEffect, useMemo, useState } from 'react'
import { ImageIcon, ListChecks, Loader2, Plus, Sparkles, Type, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ImageUploader } from '@/components/social/image-uploader'
import { postsAPI } from '@/services/api'
import { AI_WRITING_PROMPTS, improvePostDraft } from '@/services/ai-writing'
import { useAuthStore } from '@/lib/store'
import { FEED_POST_TYPES, normalizeFeedPostType, type FeedCreatePostType } from '@/lib/feed/post-create'
import { toast } from 'sonner'

interface CreatePostModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPosted: () => void
  initialType?: FeedCreatePostType
}

function emptyPollOptions() {
  return [
    { id: crypto.randomUUID(), text: '' },
    { id: crypto.randomUUID(), text: '' },
  ]
}

export function CreatePostModal({
  open,
  onOpenChange,
  onPosted,
  initialType = 'text',
}: CreatePostModalProps) {
  const userRole = useAuthStore((s) => s.user?.role)
  const [postType, setPostType] = useState<FeedCreatePostType>('text')
  const [postContent, setPostContent] = useState('')
  const [pollOptions, setPollOptions] = useState(emptyPollOptions)
  const [pollDuration, setPollDuration] = useState('7 days')
  const [uploadedMedia, setUploadedMedia] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [caption, setCaption] = useState('')
  const [aiLoading, setAiLoading] = useState(false)

  const resetForm = () => {
    setPostType('text')
    setPostContent('')
    setPollOptions(emptyPollOptions())
    setPollDuration('7 days')
    setUploadedMedia([])
    setCaption('')
  }

  useEffect(() => {
    if (!open) return
    resetForm()
    setPostType(normalizeFeedPostType(userRole, initialType))
  }, [open, userRole, initialType])

  const charCount = postContent.length
  const canSubmit = useMemo(() => {
    if (postType === 'text') return Boolean(postContent.trim())
    if (postType === 'image') return uploadedMedia.length > 0 || Boolean(caption.trim())
    return Boolean(postContent.trim())
  }, [postType, postContent, uploadedMedia.length, caption])

  const handleClose = (next: boolean) => {
    if (!submitting && !aiLoading) {
      if (!next) resetForm()
      onOpenChange(next)
    }
  }

  const handleAiAssist = async (tone: (typeof AI_WRITING_PROMPTS)[number]['tone']) => {
    const draft = postType === 'image' ? caption : postContent
    if (!draft.trim()) {
      toast.error('Write a draft first, then ask AI to improve it')
      return
    }
    setAiLoading(true)
    try {
      const result = await improvePostDraft({ content: draft, tone })
      if (postType === 'image') setCaption(result.improved)
      else setPostContent(result.improved)
      toast.success('Draft improved')
    } catch {
      // TODO: Remove once POST /api/ai/improve-post exists
      toast.message('AI writing assistant', {
        description: 'UI is ready. Backend endpoint /api/ai/improve-post is not connected yet.',
      })
    } finally {
      setAiLoading(false)
    }
  }

  const handleSubmit = async () => {
    const textContent = postContent.trim()
    const resolvedType = normalizeFeedPostType(userRole, postType)

    if (resolvedType === 'poll') {
      if (!textContent) {
        toast.error('Add a question for your poll')
        return
      }
      const options = pollOptions.filter((o) => o.text.trim()).map((o) => ({ id: o.id, text: o.text.trim() }))
      if (options.length < 2) {
        toast.error('Add at least 2 poll options')
        return
      }
    } else if (resolvedType === 'text' && !textContent) {
      toast.error('Write something to post')
      return
    } else if (resolvedType === 'image' && uploadedMedia.length === 0) {
      toast.error('Upload at least one image')
      return
    }

    setSubmitting(true)
    try {
      const options =
        resolvedType === 'poll'
          ? pollOptions.filter((o) => o.text.trim()).map((o) => ({ id: o.id, text: o.text.trim() }))
          : undefined

      const content =
        resolvedType === 'text'
          ? textContent
          : resolvedType === 'image'
            ? caption.trim() || ' '
            : textContent

      await postsAPI.createPost({
        content,
        media: resolvedType === 'image' ? uploadedMedia : [],
        post_type: resolvedType,
        poll_details: options ? { options } : undefined,
      })

      resetForm()
      onOpenChange(false)
      onPosted()
      toast.success('Post published')
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Could not publish post'
      toast.error(typeof detail === 'string' ? detail : 'Could not publish post')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-[20px]">
        <DialogHeader>
          <DialogTitle className="tracking-tight">Create post</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-3 gap-1.5 rounded-[14px] border border-border bg-muted/40 p-1">
            {FEED_POST_TYPES.map((type) => {
              const active = postType === type
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPostType(type)}
                  className={`inline-flex items-center justify-center gap-2 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-all ${
                    active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {type === 'text' && <Type className="h-4 w-4" />}
                  {type === 'image' && <ImageIcon className="h-4 w-4" />}
                  {type === 'poll' && <ListChecks className="h-4 w-4" />}
                  <span className="capitalize">{type}</span>
                </button>
              )
            })}
          </div>

          {postType === 'text' && (
            <div className="space-y-2">
              <Textarea
                placeholder="Share a thought, update, question, or resource..."
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                className="min-h-[200px] resize-y text-base leading-relaxed"
              />
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{charCount} characters</span>
              </div>
            </div>
          )}

          {postType === 'image' && (
            <div className="space-y-3">
              <Textarea
                placeholder="Add an optional caption..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="min-h-[96px] resize-none text-sm"
              />
              <ImageUploader
                onUpload={(urls) => setUploadedMedia((prev) => [...prev, ...urls])}
                maxFiles={6}
                maxSizeMB={8}
              />
              <p className="text-xs text-muted-foreground">
                Image-only and image-with-caption posts are both supported.
              </p>
            </div>
          )}

          {postType === 'poll' && (
            <div className="space-y-3">
              <Textarea
                placeholder="Ask your poll question..."
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                className="min-h-[96px] resize-none text-sm"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={opt.id} className="flex gap-2">
                    <Input
                      placeholder={`Option ${idx + 1}`}
                      value={opt.text}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((o) => (o.id === opt.id ? { ...o, text: e.target.value } : o))
                        )
                      }
                      className="h-10"
                    />
                    {pollOptions.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-10 px-2 shrink-0"
                        onClick={() => setPollOptions((prev) => prev.filter((o) => o.id !== opt.id))}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 6 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() =>
                      setPollOptions((prev) => [...prev, { id: crypto.randomUUID(), text: '' }])
                    }
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add option
                  </Button>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Duration</label>
                <select
                  value={pollDuration}
                  onChange={(e) => setPollDuration(e.target.value)}
                  className="h-10 w-full rounded-[14px] border border-border bg-card px-3 text-sm"
                >
                  <option>1 day</option>
                  <option>3 days</option>
                  <option>7 days</option>
                  <option>14 days</option>
                </select>
              </div>
            </div>
          )}

          {/* AI writing assistant — UI ready; backend TODO */}
          {(postType === 'text' || postType === 'image' || postType === 'poll') && (
            <div className="rounded-[14px] border border-violet-200 bg-violet-50/60 p-3 space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-violet-800">
                <Sparkles className="w-4 h-4" />
                AI writing assistant
              </div>
              <p className="text-[11px] text-violet-700/80">
                Improve tone before publishing. Backend endpoint pending.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {AI_WRITING_PROMPTS.map((prompt) => (
                  <Button
                    key={prompt.id}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs border-violet-200 bg-white hover:bg-violet-50"
                    disabled={aiLoading || submitting}
                    onClick={() => void handleAiAssist(prompt.tone)}
                  >
                    {aiLoading ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                    {prompt.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => handleClose(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button disabled={!canSubmit || submitting} onClick={() => void handleSubmit()}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  Posting...
                </>
              ) : (
                'Post'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
