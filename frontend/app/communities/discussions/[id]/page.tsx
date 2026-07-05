'use client'

import { use, useState } from 'react'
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
import { UserNameWithBadge } from '@/components/social/verified-badge'
import { ReportModal } from '@/components/moderation/report-modal'
import { COMMUNITY_CARD, COMMUNITY_CONTAINER, COMMUNITY_STACK } from '@/lib/community/layout'
import { copyDiscussionLink, shareDiscussionLink } from '@/lib/community/share-discussion'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import {
  useDiscussion,
  useLikeDiscussion,
  useShareDiscussion,
} from '@/lib/hooks/api/use-communities'
import { formatTimeAgo, getInitials } from '@/lib/utils/format'
import { getMediaUrl } from '@/lib/config/api'

export default function DiscussionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  useProtectedRoute()
  const { id } = use(params)
  const { data: discussion, isLoading, isError, refetch } = useDiscussion(id)
  const likeDiscussion = useLikeDiscussion()
  const shareDiscussion = useShareDiscussion()
  const [reportOpen, setReportOpen] = useState(false)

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

        <article className={`${COMMUNITY_CARD} space-y-5`}>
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

          <p className="whitespace-pre-wrap text-base leading-relaxed text-foreground">{discussion.content}</p>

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

          <div className="flex justify-end">
            <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => setReportOpen(true)}>
              Report discussion
            </Button>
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

      <ReportModal
        open={reportOpen}
        onOpenChange={setReportOpen}
        reportType="post"
        contentId={id}
        title="Report Discussion"
      />
    </AppShell>
  )
}
