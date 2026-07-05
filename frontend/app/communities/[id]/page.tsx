'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Flame, Pin, Plus, TrendingUp } from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { DiscussionCard, type DiscussionView } from '@/components/community/discussion-card'
import { DISCUSSION_PANEL_CLASS } from '@/lib/community/discussion-styles'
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

function DiscussionSection({
  title,
  icon: Icon,
  items,
  category,
  onLike,
  onShare,
  likePending,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  items: ApiDiscussion[]
  category: string
  onLike: (id: string) => void
  onShare: (discussion: DiscussionView) => void
  likePending: boolean
}) {
  if (items.length === 0) return null
  return (
    <div className="space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <Icon className="h-4 w-4" />
        {title}
      </h3>
      {items.map((d) => (
        <DiscussionCard
          key={`${title}-${d.id}`}
          discussion={toDiscussionView(d, category)}
          variant="compact"
          onLike={onLike}
          onShare={onShare}
          likePending={likePending}
        />
      ))}
    </div>
  )
}

export default function CommunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  useProtectedRoute()
  const { id } = use(params)
  const { data: community, isLoading, refetch: refetchCommunity } = useCommunity(id)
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
      <AppShell>
        <CardSkeleton count={3} />
      </AppShell>
    )
  }

  const categoryName = community?.name ?? 'Community'

  return (
    <AppShell title={community?.name || 'Community'} mainClassName="p-0">
      <div className="border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-4">
          <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
            <Link href="/community">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Community
            </Link>
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-6 p-6">
        {community && (
          <div className={`${DISCUSSION_PANEL_CLASS} p-6`}>
            <h1 className="text-2xl font-bold text-foreground">{community.name}</h1>
            <p className="mt-2 text-muted-foreground">{community.description}</p>
            <p className="mt-2 text-sm text-muted-foreground">{community.member_count} members</p>

            {community.tags && community.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {community.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-secondary px-3 py-1 text-sm text-muted-foreground"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {community.activity && isMember && (
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
                <div className="text-center">
                  <p className="text-lg font-semibold text-foreground">{community.activity.total_discussions}</p>
                  <p className="text-xs text-muted-foreground">Discussions</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-semibold text-foreground">{community.activity.discussions_this_week}</p>
                  <p className="text-xs text-muted-foreground">This week</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-semibold text-foreground">{community.activity.total_likes}</p>
                  <p className="text-xs text-muted-foreground">Likes</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-semibold text-foreground">{community.activity.total_comments}</p>
                  <p className="text-xs text-muted-foreground">Comments</p>
                </div>
              </div>
            )}

            <div className="mt-4 flex gap-2">
              {!isMember && (
                <Button size="sm" onClick={handleJoin} disabled={join.isPending} className="glow-primary">
                  Join
                </Button>
              )}
              {isMember && (
                <>
                  <Button size="sm" variant="outline" onClick={handleLeave} disabled={leave.isPending}>
                    Leave
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setShowForm(!showForm)}>
                    <Plus className="mr-1 h-4 w-4" /> New discussion
                  </Button>
                </>
              )}
            </div>

            {!isMember && (
              <p className="mt-4 rounded-lg border border-border/50 bg-secondary/50 p-3 text-sm text-muted-foreground">
                Join this community to participate in discussions and access community content.
              </p>
            )}
          </div>
        )}

        {isMember && showForm && (
          <form onSubmit={handleDiscussion} className={`${DISCUSSION_PANEL_CLASS} space-y-3 p-4`}>
            <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Textarea placeholder="Content" value={content} onChange={(e) => setContent(e.target.value)} required />
            <Button type="submit" className="glow-primary" disabled={createDiscussion.isPending}>
              Post discussion
            </Button>
          </form>
        )}

        {isMember && discussionData && (
          <div className="space-y-8">
            <DiscussionSection
              title="Pinned"
              icon={Pin}
              items={discussionData.pinned}
              category={categoryName}
              onLike={handleLike}
              onShare={handleShare}
              likePending={likeDiscussion.isPending}
            />
            <DiscussionSection
              title="Trending"
              icon={Flame}
              items={discussionData.trending.filter((d) => !d.is_pinned)}
              category={categoryName}
              onLike={handleLike}
              onShare={handleShare}
              likePending={likeDiscussion.isPending}
            />
            <DiscussionSection
              title="Recent"
              icon={TrendingUp}
              items={discussionData.recent.filter((d) => !d.is_pinned)}
              category={categoryName}
              onLike={handleLike}
              onShare={handleShare}
              likePending={likeDiscussion.isPending}
            />
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">All Discussions</h2>
              {discussionData.discussions.map((d) => (
                <DiscussionCard
                  key={d.id}
                  discussion={toDiscussionView(d, categoryName)}
                  variant="compact"
                  onLike={handleLike}
                  onShare={handleShare}
                  likePending={likeDiscussion.isPending}
                />
              ))}
              {discussionData.discussions.length === 0 && (
                <p className="text-sm text-muted-foreground">No discussions yet.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}
