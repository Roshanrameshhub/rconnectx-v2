'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Pin } from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { DiscussionActionBar } from '@/components/community/discussion-action-bar'
import { DiscussionComments } from '@/components/community/discussion-comments'
import { UserNameWithBadge } from '@/components/social/verified-badge'
import { ReportModal } from '@/components/moderation/report-modal'
import { DISCUSSION_CARD_CLASS, DISCUSSION_PANEL_CLASS } from '@/lib/community/discussion-styles'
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
  const { data: discussion, isLoading } = useDiscussion(id)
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
        <div className="mx-auto max-w-6xl p-6">
          <CardSkeleton count={2} />
        </div>
      </AppShell>
    )
  }

  if (!discussion) {
    return (
      <AppShell title="Discussion not found" mainClassName="p-0">
        <div className="mx-auto max-w-6xl p-6">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/community" className="text-primary">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Community
            </Link>
          </Button>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell title={discussion.title} mainClassName="p-0">
      <div className="border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-6 py-4">
          <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
            <Link href="/community">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Community
            </Link>
          </Button>
          <span className="text-muted-foreground">·</span>
          <Link
            href={`/communities/${discussion.community_id}`}
            className="text-sm text-muted-foreground transition-colors hover:text-primary"
          >
            {discussion.community_name || 'Community'}
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-6 p-6 pb-24 md:pb-6">
        <article className={`${DISCUSSION_CARD_CLASS} p-6`}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {discussion.is_pinned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                <Pin className="h-3 w-3" />
                Pinned
              </span>
            )}
            {discussion.community_name && (
              <span className="rounded-full bg-secondary/60 px-2 py-0.5 text-xs text-muted-foreground">
                {discussion.community_name}
              </span>
            )}
          </div>

          <h1 className="mb-4 text-2xl font-bold text-foreground md:text-3xl">{discussion.title}</h1>

          <div className="mb-5 flex items-start gap-4">
            <Avatar className="h-10 w-10">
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
                className="font-semibold"
              />
              <p className="text-sm text-muted-foreground">{formatTimeAgo(discussion.created_at)}</p>
            </div>
          </div>

          <p className="whitespace-pre-wrap text-foreground leading-relaxed">{discussion.content}</p>

          <div className="mt-6 border-t border-border/40 pt-4">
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

          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => setReportOpen(true)}>
              Report discussion
            </Button>
          </div>
        </article>

        <section id="comments" className={`${DISCUSSION_PANEL_CLASS} p-6`}>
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
