'use client'

import { Suspense, useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Flame, MessageSquare, Plus, TrendingUp } from 'lucide-react'
import { toast } from 'sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { AppShell } from '@/components/layout/app-shell'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { CommunityHero } from '@/components/community/community-hero'
import { CommunityPageHeader } from '@/components/community/community-page-header'
import { CommunityErrorCard } from '@/components/community/community-error-card'
import { CommunityListCard } from '@/components/community/community-list-card'
import { CategoryPills } from '@/components/community/category-pills'
import { DiscussionSectionCard } from '@/components/community/discussion-section-card'
import { matchesSearch } from '@/components/community/community-search'
import { DiscussionCard, type DiscussionView } from '@/components/community/discussion-card'
import {
  DiscussionFiltersBar,
  applyDiscussionFilters,
  sortDiscussions,
  type DiscussionFilters,
  type DiscussionSort,
} from '@/components/community/discussion-filters'
import { shareDiscussionLink } from '@/lib/community/share-discussion'
import { COMMUNITY_CONTAINER, COMMUNITY_SECTION_TITLE, COMMUNITY_STACK } from '@/lib/community/layout'
import { communitiesAPI } from '@/services/api'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { useJoinCommunity, useLeaveCommunity, useLikeDiscussion, useShareDiscussion } from '@/lib/hooks/api/use-communities'
import type { ApiCommunity, ApiDiscussion } from '@/lib/types/api'

const DEFAULT_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'technology', label: 'Technology' },
  { id: 'ai', label: 'AI' },
  { id: 'startup', label: 'Startup' },
  { id: 'business', label: 'Business' },
  { id: 'design', label: 'Design' },
  { id: 'open-source', label: 'Open Source' },
]

export default function CommunityPage() {
  return (
    <Suspense fallback={<div className={`${COMMUNITY_CONTAINER} text-sm text-muted-foreground`}>Loading community...</div>}>
      <CommunityPageContent />
    </Suspense>
  )
}

function CommunityPageContent() {
  useProtectedRoute()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const likeMutation = useLikeDiscussion()
  const shareMutation = useShareDiscussion()
  const joinMutation = useJoinCommunity()
  const leaveMutation = useLeaveCommunity()

  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedCommunity, setSelectedCommunity] = useState('All Topics')
  const [sortBy, setSortBy] = useState<DiscussionSort>('hot')
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') ?? '')
  const [filters, setFilters] = useState<DiscussionFilters>({
    unanswered: false,
    solved: false,
    pinnedOnly: false,
  })

  const communitiesQuery = useQuery({
    queryKey: ['communities'],
    queryFn: async () => {
      const { data } = await communitiesAPI.getAll()
      return (data.communities ?? []) as ApiCommunity[]
    },
  })

  const discussionsQuery = useQuery({
    queryKey: ['community-feed', sortBy],
    queryFn: async () => {
      const commRes = await communitiesAPI.getAll()
      const comms = (commRes.data.communities ?? []) as ApiCommunity[]
      const memberCommunities = comms.filter((c) => c.is_member)
      const apiSort = sortBy === 'new' ? 'recent' : sortBy === 'top' || sortBy === 'most_liked' ? 'top' : 'trending'
      const allDiscussions: DiscussionView[] = []

      for (const comm of memberCommunities) {
        try {
          const { data } = await communitiesAPI.getDiscussions(comm.id, apiSort)
          for (const d of (data.discussions ?? []) as ApiDiscussion[]) {
            const score = (d.likes_count ?? 0) + (d.comments_count ?? 0) * 2
            allDiscussions.push({
              ...d,
              category: comm.name,
              hot: score >= 5,
              solved: (d.title?.toLowerCase().includes('[solved]') ?? false) || d.content?.toLowerCase().includes('solved'),
            })
          }
        } catch {
          // skip unavailable communities
        }
      }
      return allDiscussions
    },
    enabled: communitiesQuery.isSuccess,
    staleTime: 1000 * 60 * 2,
  })

  const communities = communitiesQuery.data ?? []
  const discussions = discussionsQuery.data ?? []

  const categoryPills = useMemo(() => {
    const tagPills = new Set<string>()
    communities.forEach((c) => (c.tags || []).forEach((t) => tagPills.add(t.toLowerCase())))
    const dynamic = DEFAULT_CATEGORIES.filter(
      (c) => c.id === 'all' || tagPills.has(c.id) || communities.some((cm) => cm.name.toLowerCase().includes(c.id))
    )
    return dynamic
  }, [communities])

  const communityPills = useMemo(
    () => [
      { id: 'All Topics', label: 'All Topics' },
      ...communities.slice(0, 8).map((c) => ({ id: c.name, label: c.name })),
    ],
    [communities]
  )

  const trendingTags = useMemo(() => {
    const tags = new Set<string>()
    communities.forEach((c) => (c.tags || []).forEach((t) => tags.add(`#${t}`)))
    return Array.from(tags).slice(0, 8)
  }, [communities])

  const filteredDiscussions = useMemo(() => {
    let result = discussions.filter((d) => {
      const communityMatch = selectedCommunity === 'All Topics' || d.category === selectedCommunity
      const searchMatch = matchesSearch(d.title, searchQuery) || matchesSearch(d.content, searchQuery)
      const tagMatch =
        selectedCategory === 'all' ||
        d.category.toLowerCase().includes(selectedCategory) ||
        d.title.toLowerCase().includes(selectedCategory) ||
        d.content.toLowerCase().includes(selectedCategory)
      return communityMatch && searchMatch && tagMatch
    })
    result = applyDiscussionFilters(result, filters)
    result = sortDiscussions(result, sortBy)
    return result
  }, [discussions, selectedCommunity, selectedCategory, searchQuery, filters, sortBy])

  const recentDiscussions = useMemo(
    () => [...filteredDiscussions].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5),
    [filteredDiscussions]
  )

  const trendingDiscussions = useMemo(
    () => filteredDiscussions.filter((d) => d.hot).slice(0, 5),
    [filteredDiscussions]
  )

  const handleReset = () => {
    setSortBy('hot')
    setSearchQuery('')
    setSelectedCategory('all')
    setSelectedCommunity('All Topics')
    setFilters({ unanswered: false, solved: false, pinnedOnly: false })
  }

  const handleLike = useCallback(
    async (discussionId: string) => {
      try {
        await likeMutation.mutateAsync(discussionId)
      } catch {
        toast.error('Could not update like')
      }
    },
    [likeMutation]
  )

  const handleShare = useCallback(
    async (discussion: DiscussionView) => {
      try {
        await shareDiscussionLink(discussion.id, {
          title: discussion.title,
          recordShare: () => shareMutation.mutateAsync(discussion.id),
        })
      } catch {
        toast.error('Could not share')
      }
    },
    [shareMutation]
  )

  const handleJoinToggle = async (communityId: string) => {
    const community = communities.find((c) => c.id === communityId)
    if (!community) return
    try {
      if (community.is_member) {
        await leaveMutation.mutateAsync(communityId)
        toast.success('Left community')
      } else {
        await joinMutation.mutateAsync(communityId)
        toast.success('Joined community')
      }
      await queryClient.invalidateQueries({ queryKey: ['communities'] })
      await queryClient.invalidateQueries({ queryKey: ['community-feed'] })
    } catch {
      toast.error('Could not update membership')
    }
  }

  const loading = communitiesQuery.isLoading || discussionsQuery.isLoading
  const hasError = communitiesQuery.isError || discussionsQuery.isError

  return (
    <AppShell title="Community" mainClassName="p-0">
      <div className={`${COMMUNITY_CONTAINER} ${COMMUNITY_STACK}`}>
        <CommunityPageHeader
          title="Communities"
          backFallbackHref="/network?tab=communities"
          breadcrumbs={[
            { label: 'Network', href: '/network' },
            { label: 'Communities' },
          ]}
          actions={
            <Link href="/communities/new">
              <Button className="glow-primary">
                <Plus className="mr-2 h-4 w-4" />
                New Community
              </Button>
            </Link>
          }
        />

        {hasError && (
          <CommunityErrorCard
            onRetry={() => {
              void communitiesQuery.refetch()
              void discussionsQuery.refetch()
            }}
          />
        )}

        {!hasError && (
          <>
            <CommunityHero communities={communities} discussionCount={discussions.length} trendingTags={trendingTags} />

            <div className="space-y-3">
              <h2 className={COMMUNITY_SECTION_TITLE}>Browse by topic</h2>
              <CategoryPills categories={categoryPills} selected={selectedCategory} onSelect={setSelectedCategory} />
            </div>

            <div className="space-y-3">
              <h2 className={COMMUNITY_SECTION_TITLE}>Communities</h2>
              {loading ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                  <CardSkeleton count={3} />
                </div>
              ) : communities.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title="No communities yet"
                  description="Create the first community and bring people together."
                  action={
                    <Button asChild className="glow-primary">
                      <Link href="/communities/new">Create Community</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {communities.map((community, index) => (
                    <CommunityListCard
                      key={community.id}
                      community={community}
                      index={index}
                      onJoinToggle={handleJoinToggle}
                      joinPending={joinMutation.isPending || leaveMutation.isPending}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h2 className={COMMUNITY_SECTION_TITLE}>Discussions</h2>
              <CategoryPills
                categories={communityPills}
                selected={selectedCommunity}
                onSelect={setSelectedCommunity}
              />
            </div>

            <DiscussionFiltersBar
              sortBy={sortBy}
              onSortChange={setSortBy}
              filters={filters}
              onFiltersChange={setFilters}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onReset={handleReset}
            />

            {loading && <CardSkeleton count={4} />}

            {!loading && filteredDiscussions.length === 0 && (
              <EmptyState
                icon={MessageSquare}
                title="No discussions yet"
                description="Be the first to start a discussion. Join a community to participate."
                action={
                  <Button asChild variant="outline">
                    <Link href="/network?tab=communities">Explore Communities</Link>
                  </Button>
                }
              />
            )}

            {!loading && filteredDiscussions.length > 0 && (
              <div className="space-y-6">
                {trendingDiscussions.length > 0 && (
                  <DiscussionSectionCard title="Trending Discussions" icon={Flame}>
                    {trendingDiscussions.map((d, i) => (
                      <DiscussionCard
                        key={`trending-${d.id}`}
                        discussion={d}
                        index={i}
                        searchQuery={searchQuery}
                        onLike={handleLike}
                        onShare={handleShare}
                        likePending={likeMutation.isPending}
                      />
                    ))}
                  </DiscussionSectionCard>
                )}

                {recentDiscussions.length > 0 && (
                  <DiscussionSectionCard title="Recent Discussions" icon={TrendingUp}>
                    {recentDiscussions.map((d, i) => (
                      <DiscussionCard
                        key={`recent-${d.id}`}
                        discussion={d}
                        index={i}
                        searchQuery={searchQuery}
                        onLike={handleLike}
                        onShare={handleShare}
                        likePending={likeMutation.isPending}
                      />
                    ))}
                  </DiscussionSectionCard>
                )}

                <DiscussionSectionCard title="All Discussions" icon={MessageSquare}>
                  {filteredDiscussions.map((d, i) => (
                    <DiscussionCard
                      key={d.id}
                      discussion={d}
                      index={i}
                      searchQuery={searchQuery}
                      onLike={handleLike}
                      onShare={handleShare}
                      likePending={likeMutation.isPending}
                    />
                  ))}
                </DiscussionSectionCard>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}
