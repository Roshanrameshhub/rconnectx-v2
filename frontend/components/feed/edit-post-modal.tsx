'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ImageUploader } from '@/components/social/image-uploader'
import { postsAPI } from '@/services/api'
import { toast } from 'sonner'

export interface EditPostTarget {
  id: string
  content: string
  media?: string[]
}

interface EditPostModalProps {
  post: EditPostTarget | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated?: () => void
}

export function EditPostModal({ post, open, onOpenChange, onUpdated }: EditPostModalProps) {
  const [content, setContent] = useState('')
  const [media, setMedia] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (post && open) {
      setContent(post.content)
      setMedia(post.media ?? [])
    }
  }, [post, open])

  const handleSave = async () => {
    if (!post || !content.trim()) return
    setSaving(true)
    try {
      await postsAPI.updatePost(post.id, { content: content.trim(), media })
      toast.success('Post updated')
      onOpenChange(false)
      onUpdated?.()
    } catch {
      toast.error('Could not update post')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit post</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={5}
            placeholder="What's on your mind?"
            disabled={saving}
          />
          {media.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {media.map((url) => (
                <div key={url} className="relative">
                  <img src={url} alt="" className="h-20 w-20 rounded-lg object-cover border" />
                  <button
                    type="button"
                    className="absolute -top-1 -right-1 rounded-full bg-destructive text-destructive-foreground w-5 h-5 text-xs"
                    onClick={() => setMedia((prev) => prev.filter((u) => u !== url))}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <ImageUploader onUpload={(urls) => setMedia((prev) => [...prev, ...urls])} maxFiles={4} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving || !content.trim()}>
            {saving ? 'Saving...' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
