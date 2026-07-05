'use client'

import { use, useState } from 'react'
import { Flame, MessageSquare, Pin, TrendingUp } from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { CommunityPageHeader } from '@/components/community/community-page-header'
import { CommunityDetailHero } from '@/components/community/community-detail-hero'
import { CommunityErrorCard } from '@/components/community/community-error-card'
import { DiscussionSectionCard } from '@/components/community/discussion-section-card'
import { DiscussionCard, type DiscussionView } from '@/components/community/discussion-card'
import { COMMUNITY_CARD, COMMUNITY_CONTAINER, COMMUNITY_STACK } from '@/lib/community/layout'
import { shareDiscussionLink } from '@/lib/community/share-discussion'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import {
  useCommunity,
  useCreateDiscussion,
  useDiscussions,
  useJoinCommunity,
  useLeaveCommunity,
  useLikeDiscussion,
  useShareDiscussion,
} from '@/lib/hooks/api/use-communities'
import type { ApiDiscussion } from '@/lib/types/api'

function toDiscussionView(d: ApiDiscussion, category: string): DiscussionView {
  const score = (d.likes_count ?? 0) + (d.comments_count ?? 0) * 2
  return {
    ...d,
    category,
    hot: score >= 5,
    solved: d.title?.toLowerCase().includes('[solved]') || d.content?.toLowerCase().includes('solved'),
  }
}

export default function CommunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  useProtectedRoute()
  const { id } = use(params)
  const { data: community, isLoading, isError, refetch: refetchCommunity } = useCommunity(id)
  const isMember = community?.is_member ?? false
  const { data: discussionData, refetch: refetchDiscussions } = useDiscussions(id, 'recent', isMember)
  const join = useJoinCommunity()
  const leave = useLeaveCommunity()
  const createDiscussion = useCreateDiscussion(id)
  const likeDiscussion = useLikeDiscussion()
  const shareDiscussion = useShareDiscussion()
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')

  const categoryName = community?.name ?? 'Community'

  const handleJoin = async () => {
    try {
      await join.mutateAsync(id)
      toast.success('Joined community')
      refetchCommunity()
    } catch {
      toast.error('Could not join')
    }
  }

  const handleLeave = async () => {
    try {
      await leave.mutateAsync(id)
      toast.success('Left community')
      refetchCommunity()
    } catch {
      toast.error('Could not leave')
    }
  }

  const handleDiscussion = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createDiscussion.mutateAsync({ title, content })
      setTitle('')
      setContent('')
      setShowForm(false)
      refetchDiscussions()
      toast.success('Discussion created')
    } catch {
      toast.error('Could not create discussion')
    }
  }

  const handleLike = async (discussionId: string) => {
    try {
      await likeDiscussion.mutateAsync(discussionId)
    } catch {
      toast.error('Could not update like')
    }
  }

  const handleShare = async (discussion: DiscussionView) => {
    try {
      await shareDiscussionLink(discussion.id, {
        title: discussion.title,
        recordShare: () => shareDiscussion.mutateAsync(discussion.id),
      })
    } catch {
      toast.error('Could not share')
    }
  }

  if (isLoading) {
    return (
      <AppShell mainClassName="p-0">
        <div className={COMMUNITY_CONTAINER}>
          <CardSkeleton count={3} />
        </div>
      </AppShell>
    )
  }

  if (isError || !community) {
    return (
      <AppShell mainClassName="p-0">
        <div className={`${COMMUNITY_CONTAINER} ${COMMUNITY_STACK}`}>
          <CommunityPageHeader
            title="Community"
            backFallbackHref="/community"
            breadcrumbs={[
              { label: 'Network', href: '/network' },
              { label: 'Communities', href: '/community' },
            ]}
          />
          <CommunityErrorCard title="Community not found" onRetry={() => refetchCommunity()} />
        </div>
      </AppShell>
    )
  }

  const renderDiscussions = (items: ApiDiscussion[], sectionKey: string) =>
    items.map((d, i) => (
      <DiscussionCard
        key={`${sectionKey}-${d.id}`}
        discussion={toDiscussionView(d, categoryName)}
        index={i}
        onLike={handleLike}
        onShare={handleShare}
        likePending={likeDiscussion.isPending && likeDiscussion.variables === d.id}
      />
    ))

  return (
    <AppShell title={community.name} mainClassName="p-0">
      <div className={`${COMMUNITY_CONTAINER} ${COMMUNITY_STACK}`}>
        <CommunityPageHeader
          title={community.name}
          backFallbackHref="/community"
          breadcrumbs={[
            { label: 'Network', href: '/network' },
            { label: 'Communities', href: '/community' },
            { label: community.name },
          ]}
        />

        <CommunityDetailHero
          community={community}
          isMember={isMember}
          onJoin={handleJoin}
          onLeave={handleLeave}
          onCreateDiscussion={() => setShowForm(true)}
          joinPending={join.isPending}
          leavePending={leave.isPending}
        />

        {isMember && showForm && (
          <form onSubmit={handleDiscussion} className={`${COMMUNITY_CARD} space-y-4`}>
            <h2 className="text-xl font-semibold">Create Discussion</h2>
            <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Textarea placeholder="What would you like to discuss?" value={content} onChange={(e) => setContent(e.target.value)} required className="min-h-[120px]" />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" className="glow-primary" disabled={createDiscussion.isPending}>
                Post discussion
              </Button>
            </div>
          </form>
        )}

        {isMember && discussionData && (
          <div className="space-y-6">
            {discussionData.pinned.length > 0 && (
              <DiscussionSectionCard title="Pinned" icon={Pin}>
                {renderDiscussions(discussionData.pinned, 'pinned')}
              </DiscussionSectionCard>
            )}

            <DiscussionSectionCard
              title="Trending Discussions"
              icon={Flame}
              empty={discussionData.trending.filter((d) => !d.is_pinned).length === 0}
              emptyAction={
                isMember ? (
                  <Button onClick={() => setShowForm(true)} className="glow-primary">
                    Create Discussion
                  </Button>
                ) : undefined
              }
            >
              {renderDiscussions(discussionData.trending.filter((d) => !d.is_pinned), 'trending')}
            </DiscussionSectionCard>

            <DiscussionSectionCard title="Recent Discussions" icon={TrendingUp}>
              {renderDiscussions(discussionData.recent.filter((d) => !d.is_pinned), 'recent')}
            </DiscussionSectionCard>

            <DiscussionSectionCard
              title="All Discussions"
              icon={MessageSquare}
              empty={discussionData.discussions.length === 0}
              emptyAction={
                <Button onClick={() => setShowForm(true)} className="glow-primary">
                  Create Discussion
                </Button>
              }
            >
              {renderDiscussions(discussionData.discussions, 'all')}
            </DiscussionSectionCard>
          </div>
        )}
      </div>
    </AppShell>
  )
}
