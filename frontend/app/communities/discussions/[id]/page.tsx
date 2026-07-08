'use client'

import { use, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pin } from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { CommunityPageHeader } from '@/components/community/community-page-header'
import { CommunityErrorCard } from '@/components/community/community-error-card'
import { DiscussionActionBar } from '@/components/community/discussion-action-bar'
import { DiscussionComments } from '@/components/community/discussion-comments'
import { ActionMenu } from '@/components/moderation/action-menu'
import { getDiscussionLink } from '@/lib/content-links'
import { COMMUNITY_CARD, COMMUNITY_CONTAINER, COMMUNITY_STACK } from '@/lib/community/layout'
import { copyDiscussionLink, shareDiscussionLink } from '@/lib/community/share-discussion'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import {
  useDiscussion,
  useLikeDiscussion,
  useShareDiscussion,
  useDeleteDiscussion,
  useUpdateDiscussion,
} from '@/lib/hooks/api/use-communities'
import { useAuthStore } from '@/lib/store'
import { formatTimeAgo, getInitials } from '@/lib/utils/format'
import { getMediaUrl } from '@/lib/config/api'
import { UserNameWithBadge } from '@/components/social/verified-badge'
import { LinkifiedText } from '@/components/content/linkified-text'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export default function DiscussionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  useProtectedRoute()
  const { id } = use(params)
  const router = useRouter()
  const currentUser = useAuthStore((s) => s.user)
  const { data: discussion, isLoading, isError, refetch } = useDiscussion(id)
  const likeDiscussion = useLikeDiscussion()
  const shareDiscussion = useShareDiscussion()
  const updateDiscussion = useUpdateDiscussion()
  const deleteDiscussion = useDeleteDiscussion()
  const [editOpen, setEditOpen] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editContent, setEditContent] = useState('')

  const handleLike = async () => {
    try {
      await likeDiscussion.mutateAsync(id)
    } catch {
      toast.error('Could not update like')
    }
  }

  const handleShare = async () => {
    if (!discussion) return
    try {
      await shareDiscussionLink(id, {
        title: discussion.title,
        recordShare: () => shareDiscussion.mutateAsync(id),
      })
    } catch {
      toast.error('Could not share')
    }
  }

  const handleCopyLink = async () => {
    try {
      await copyDiscussionLink(id)
    } catch {
      toast.error('Could not copy link')
    }
  }

  const isOwner = currentUser?.id === discussion?.author?.id

  const openEdit = () => {
    if (!discussion) return
    setEditTitle(discussion.title)
    setEditContent(discussion.content)
    setEditOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!editTitle.trim() || !editContent.trim()) return
    try {
      await updateDiscussion.mutateAsync({
        discussionId: id,
        data: { title: editTitle.trim(), content: editContent.trim() },
      })
      setEditOpen(false)
      toast.success('Discussion updated')
      refetch()
    } catch {
      toast.error('Could not update discussion')
    }
  }

  const handleDelete = async () => {
    try {
      await deleteDiscussion.mutateAsync(id)
      toast.success('Discussion deleted')
      router.push(`/communities/${discussion?.community_id ?? '/community'}`)
    } catch {
      toast.error('Could not delete discussion')
      throw new Error('delete failed')
    }
  }

  if (isLoading) {
    return (
      <AppShell mainClassName="p-0">
        <div className={COMMUNITY_CONTAINER}>
          <CardSkeleton count={2} />
        </div>
      </AppShell>
    )
  }

  if (isError || !discussion) {
    return (
      <AppShell mainClassName="p-0">
        <div className={`${COMMUNITY_CONTAINER} ${COMMUNITY_STACK}`}>
          <CommunityPageHeader
            title="Discussion"
            backFallbackHref="/community"
            breadcrumbs={[
              { label: 'Network', href: '/network' },
              { label: 'Communities', href: '/community' },
            ]}
          />
          <CommunityErrorCard title="Discussion not found" onRetry={() => refetch()} />
        </div>
      </AppShell>
    )
  }

  const breadcrumbs = [
    { label: 'Network', href: '/network' },
    { label: 'Communities', href: '/community' },
    { label: discussion.community_name || 'Community', href: `/communities/${discussion.community_id}` },
    { label: discussion.title },
  ]

  return (
    <AppShell title={discussion.title} mainClassName="p-0">
      <div className={`${COMMUNITY_CONTAINER} ${COMMUNITY_STACK} pb-24 md:pb-6`}>
        <CommunityPageHeader
          title={discussion.title}
          backFallbackHref={`/communities/${discussion.community_id}`}
          backLabel="Back"
          showCommunityBackLink
          breadcrumbs={breadcrumbs}
        />

        <article className={`${COMMUNITY_CARD} space-y-5 relative`}>
          <div className="absolute top-4 right-4">
            <ActionMenu
              isOwner={isOwner}
              reportType="discussion"
              contentId={id}
              copyLink={getDiscussionLink(id)}
              onEdit={isOwner ? openEdit : undefined}
              onDelete={isOwner ? handleDelete : undefined}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {discussion.is_pinned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary">
                <Pin className="h-3 w-3" />
                Pinned
              </span>
            )}
            {discussion.community_name && (
              <span className="rounded-full bg-secondary/60 px-2.5 py-0.5 text-xs text-muted-foreground">
                {discussion.community_name}
              </span>
            )}
          </div>

          <div className="flex items-start gap-4">
            <Avatar className="h-11 w-11">
              <AvatarImage src={getMediaUrl(discussion.author.avatar)} />
              <AvatarFallback className="bg-primary/15 text-primary">
                {getInitials(discussion.author.name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <UserNameWithBadge
                name={discussion.author.name}
                role={discussion.author.role}
                verified={discussion.author.is_verified}
                className="text-base font-semibold"
              />
              <p className="text-sm text-muted-foreground">{formatTimeAgo(discussion.created_at)}</p>
            </div>
          </div>

          <p className="whitespace-pre-wrap text-base leading-relaxed text-foreground">
            <LinkifiedText text={discussion.content} />
          </p>

          <div className="border-t border-border/40 pt-4">
            <DiscussionActionBar
              discussionId={id}
              liked={discussion.liked}
              likesCount={discussion.likes_count ?? 0}
              commentsCount={discussion.comments_count ?? 0}
              viewsCount={discussion.views_count ?? 0}
              sharesCount={discussion.shares_count ?? 0}
              onLike={handleLike}
              onShare={handleShare}
              onCopyLink={handleCopyLink}
              likePending={likeDiscussion.isPending}
              sharePending={shareDiscussion.isPending}
              showCopyLink
            />
          </div>
        </article>

        <section id="comments" className={COMMUNITY_CARD}>
          <DiscussionComments discussionId={id} />
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border/50 bg-background/95 p-3 backdrop-blur-xl md:hidden">
        <DiscussionActionBar
          discussionId={id}
          liked={discussion.liked}
          likesCount={discussion.likes_count ?? 0}
          commentsCount={discussion.comments_count ?? 0}
          viewsCount={discussion.views_count ?? 0}
          sharesCount={discussion.shares_count ?? 0}
          onLike={handleLike}
          onShare={handleShare}
          likePending={likeDiscussion.isPending}
          sharePending={shareDiscussion.isPending}
          className="justify-around"
        />
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit discussion</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Title" />
            <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={8} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleSaveEdit()} disabled={updateDiscussion.isPending}>
              {updateDiscussion.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
