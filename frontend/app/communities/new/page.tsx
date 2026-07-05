'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { CommunityPageHeader } from '@/components/community/community-page-header'
import { COMMUNITY_CARD, COMMUNITY_CONTAINER, COMMUNITY_STACK } from '@/lib/community/layout'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { useCreateCommunity } from '@/lib/hooks/api/use-communities'

export default function NewCommunityPage() {
  useProtectedRoute()
  const router = useRouter()
  const create = useCreateCommunity()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [errors, setErrors] = useState<{ name?: string; description?: string }>({})

  const validate = () => {
    const next: typeof errors = {}
    if (!name.trim()) next.name = 'Community name is required'
    if (name.trim().length < 3) next.name = 'Name must be at least 3 characters'
    if (description.trim().length > 500) next.description = 'Description must be under 500 characters'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    try {
      const tagList = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      const res = await create.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        tags: tagList.length > 0 ? tagList : undefined,
      })
      const id = res.data.community?.id
      toast.success('Community created')
      router.push(id ? `/communities/${id}` : '/community')
    } catch {
      toast.error('Could not create community')
    }
  }

  return (
    <AppShell title="Create Community" mainClassName="p-0">
      <div className={`${COMMUNITY_CONTAINER} ${COMMUNITY_STACK}`}>
        <CommunityPageHeader
          title="Create Community"
          backFallbackHref="/community"
          breadcrumbs={[
            { label: 'Network', href: '/network' },
            { label: 'Communities', href: '/community' },
            { label: 'Create' },
          ]}
        />

        <form onSubmit={handleSubmit} className={`mx-auto w-full max-w-2xl ${COMMUNITY_CARD} space-y-6`}>
          <div className="space-y-2">
            <Label htmlFor="name">Community Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }))
              }}
              placeholder="e.g. AI Builders"
              required
            />
            {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="desc">Description</Label>
            <Textarea
              id="desc"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }))
              }}
              placeholder="What is this community about?"
              className="min-h-[140px]"
            />
            {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="tags">Category / Tags</Label>
            <Input
              id="tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="technology, startup, ai (comma separated)"
            />
            <p className="text-xs text-muted-foreground">Helps others discover your community.</p>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href="/community">Cancel</Link>
            </Button>
            <Button type="submit" className="glow-primary sm:min-w-[160px]" disabled={create.isPending}>
              {create.isPending ? 'Creating...' : 'Create Community'}
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  )
}
