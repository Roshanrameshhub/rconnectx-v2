'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Building2,
  Filter,
  Globe2,
  Loader2,
  Lock,
  Plus,
  Rocket,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { EcosystemCreateModal } from '@/components/ecosystem/ecosystem-create-modal'
import {
  EcosystemFilterSheet,
  EMPTY_ECOSYSTEM_FILTERS,
  type EcosystemFilters,
} from '@/components/ecosystem/ecosystem-filter-sheet'
import { EcosystemPostCard, type EcosystemPost } from '@/components/ecosystem/ecosystem-post-card'
import { EditPostModal } from '@/components/feed/edit-post-modal'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import {
  FEED_CATEGORIES,
  canCreateEcosystemUpdates,
  canCreateOpportunities,
  type FeedCategoryId,
} from '@/lib/ecosystem'
import { useAuthStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import { roleLabel } from '@/lib/utils/format'
import { locationSearchMatches } from '@/lib/utils/location'
import { bookmarksAPI, meetingsAPI, messagesAPI, postsAPI, startupsAPI } from '@/services/api'

const ECOSYSTEM_PAGE_SIZE = 12

type StartupLite = {
  id: string
  name: string
  description?: string
  industry?: string
  stage?: string
}

function countActiveFilters(f: EcosystemFilters): number {
  let n = 0
  if (f.role !== 'all') n++
  if (f.location.trim()) n++
  if (f.industry.trim()) n++
  if (f.organization.trim()) n++
  if (f.startupStage !== 'all') n++
  if (f.verifiedOnly) n++
  return n
}

function Section({
  title,
  subtitle,
  count,
  children,
}: {
  title: string
  subtitle?: string
  count: number
  children: React.ReactNode
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {count > 0 && (
          <p className="shrink-0 text-xs tabular-nums text-muted-foreground">{count} items</p>
        )}
      </div>
      {children}
    </section>
  )
}

export default function EcosystemPage() {
  useProtectedRoute()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)

  const [feedPosts, setFeedPosts] = useState<EcosystemPost[]>([])
  const [loadingFeed, setLoadingFeed] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [feedCategory, setFeedCategory] = useState<FeedCategoryId>('all')
  const [filters, setFilters] = useState<EcosystemFilters>(EMPTY_ECOSYSTEM_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [savedPosts, setSavedPosts] = useState<Record<string, boolean>>({})
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({})
  const [activeContactPost, setActiveContactPost] = useState<string | null>(null)
  const [schedulingUser, setSchedulingUser] = useState<EcosystemPost['author'] | null>(null)
  const [meetingTitle, setMeetingTitle] = useState('')
  const [meetingDesc, setMeetingDesc] = useState('')
  const [meetingType, setMeetingType] = useState('Ecosystem Strategy Sync')
  const [meetingTime, setMeetingTime] = useState('')
  const [submittingMeeting, setSubmittingMeeting] = useState(false)
  const [startingChatUserId, setStartingChatUserId] = useState<string | null>(null)
  const [editPostTarget, setEditPostTarget] = useState<{
    id: string
    content: string
    media?: string[]
  } | null>(null)
  const [startups, setStartups] = useState<StartupLite[]>([])

  const fetchFeed = useCallback(
    async (pageNum: number, append: boolean) => {
      if (pageNum === 1) setLoadingFeed(true)
      else setLoadingMore(true)
      try {
        const res = await postsAPI.getFeed(pageNum, ECOSYSTEM_PAGE_SIZE, {
          filter: 'ecosystem',
          ecosystemCategory: feedCategory,
        })
        const posts = (res.data.posts || []) as EcosystemPost[]
        setHasMore(Boolean(res.data.has_more))
        setFeedPosts((prev) => (append ? [...prev, ...posts] : posts))
        setPage(pageNum)
      } catch {
        if (!append) setFeedPosts([])
        setHasMore(false)
      } finally {
        setLoadingFeed(false)
        setLoadingMore(false)
      }
    },
    [feedCategory],
  )

  useEffect(() => {
    void fetchFeed(1, false)
  }, [fetchFeed])

  useEffect(() => {
    let cancelled = false
    startupsAPI
      .getAll(1, 8)
      .then(({ data }) => {
        if (cancelled) return
        setStartups((data.startups || data || []) as StartupLite[])
      })
      .catch(() => {
        if (!cancelled) setStartups([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleLike = async (postId: string) => {
    try {
      const res = await postsAPI.likePost(postId)
      setFeedPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, liked: res.data.liked, likes_count: res.data.likes_count }
            : p,
        ),
      )
    } catch {
      toast.error('Failed to react to post')
    }
  }

  const handleSave = async (postId: string) => {
    const isSaved = savedPosts[postId]
    try {
      if (isSaved) {
        await bookmarksAPI.unsavePost(postId)
        setSavedPosts((prev) => ({ ...prev, [postId]: false }))
        toast.success('Showcase unsaved')
      } else {
        await bookmarksAPI.savePost(postId)
        setSavedPosts((prev) => ({ ...prev, [postId]: true }))
        toast.success('Showcase saved')
      }
    } catch {
      toast.error('Failed to save')
    }
  }

  const copyPostLink = async (postId: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/posts/${postId}`)
    toast.success('Link copied to clipboard')
  }

  const handleStartChat = async (userId: string) => {
    if (startingChatUserId) return
    setStartingChatUserId(userId)
    setActiveContactPost(null)
    try {
      const { data } = await messagesAPI.createConversation([userId])
      const convId = data.conversation?.id
      router.push(convId ? `/messages?conversation=${convId}` : '/messages')
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data
        ?.detail
      toast.error(typeof detail === 'string' ? detail : 'Could not start conversation')
    } finally {
      setStartingChatUserId(null)
    }
  }

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!schedulingUser?.id || !meetingTitle.trim() || !meetingTime) {
      toast.error('Please fill in all required fields')
      return
    }
    setSubmittingMeeting(true)
    try {
      await meetingsAPI.create({
        invitee_id: schedulingUser.id,
        title: meetingTitle,
        description: meetingDesc,
        scheduled_at: new Date(meetingTime).toISOString(),
        meeting_type: meetingType,
        user_time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      toast.success(`Meeting scheduled with ${schedulingUser.name}`)
      setSchedulingUser(null)
      setMeetingTitle('')
      setMeetingDesc('')
      setMeetingTime('')
    } catch {
      toast.error('Failed to schedule meeting')
    } finally {
      setSubmittingMeeting(false)
    }
  }

  const handleDelete = async (postId: string) => {
    try {
      await postsAPI.deletePost(postId)
      setFeedPosts((prev) => prev.filter((p) => p.id !== postId))
      toast.success('Post deleted')
    } catch {
      toast.error('Failed to delete post')
    }
  }

  const filteredFeed = useMemo(() => {
    return feedPosts.filter((p) => {
      const author = p.author
      if (!author) return false

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const opp = p.opportunity_details
        const matches =
          p.content?.toLowerCase().includes(q) ||
          author.name?.toLowerCase().includes(q) ||
          (opp?.title || '').toLowerCase().includes(q) ||
          (opp?.organization || '').toLowerCase().includes(q)
        if (!matches) return false
      }

      if (filters.role !== 'all' && author.role?.toLowerCase() !== filters.role) return false
      if (!locationSearchMatches(author, filters.location)) return false
      if (filters.verifiedOnly && !author.is_verified) return false

      const details = author.role_details || {}
      if (filters.startupStage !== 'all' && author.role === 'founder') {
        const stage = String(details.startup_stage || details.stage || '')
        if (stage !== filters.startupStage) return false
      }
      if (filters.industry.trim()) {
        const industry = String(details.industry || author.company || '').toLowerCase()
        if (!industry.includes(filters.industry.toLowerCase())) return false
      }
      if (filters.organization.trim()) {
        const org = (
          author.company ||
          details.company_name ||
          details.startup_name ||
          details.organization ||
          p.opportunity_details?.organization ||
          ''
        )
          .toString()
          .toLowerCase()
        if (!org.includes(filters.organization.toLowerCase())) return false
      }

      return true
    })
  }, [feedPosts, searchQuery, filters])

  const sections = useMemo(() => {
    const posts = filteredFeed
    const score = (p: EcosystemPost) =>
      (p.likes_count ?? 0) * 2 + (p.comments_count ?? 0) + (p.shares_count ?? 0)
    const trending = [...posts].sort((a, b) => score(b) - score(a)).slice(0, 6)
    const opportunities = posts.filter((p) => p.post_type === 'opportunity').slice(0, 6)
    const hiring = posts.filter((p) => p.post_type === 'hiring').slice(0, 6)
    const funding = posts.filter((p) => p.post_type === 'funding').slice(0, 6)
    const launches = posts.filter((p) => p.post_type === 'product_launch').slice(0, 6)
    const updates = posts
      .filter((p) => p.post_type === 'startup_update' || p.post_type === 'text')
      .slice(0, 9)
    const events = posts.filter(
      (p) =>
        p.post_type === 'opportunity' &&
        p.opportunity_details?.opportunity_type === 'event_invitation',
    ).slice(0, 6)
    return { trending, opportunities, hiring, funding, launches, updates, events }
  }, [filteredFeed])

  const canPublishUpdates = canCreateEcosystemUpdates(user?.role)
  const canPublishOpportunities = canCreateOpportunities(user?.role)
  const canPublishAnything = canPublishUpdates || canPublishOpportunities
  const activeFilterCount = countActiveFilters(filters)
  const showDiscovery = feedCategory === 'all'

  const renderCard = (post: EcosystemPost, idx: number) => (
    <EcosystemPostCard
      key={post.id}
      post={post}
      index={idx}
      currentUserId={user?.id}
      isSaved={!!savedPosts[post.id]}
      commentsExpanded={!!expandedComments[post.id]}
      contactOpen={activeContactPost === post.id}
      startingChat={startingChatUserId === post.author?.id}
      onLike={handleLike}
      onSave={handleSave}
      onShare={copyPostLink}
      onToggleComments={(id) =>
        setExpandedComments((prev) => ({ ...prev, [id]: !prev[id] }))
      }
      onToggleContact={(id) =>
        setActiveContactPost((prev) => (prev === id ? null : id))
      }
      onMessage={handleStartChat}
      onSchedule={(author) => {
        setActiveContactPost(null)
        setSchedulingUser(author)
      }}
      onEdit={setEditPostTarget}
      onDelete={handleDelete}
    />
  )

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6 pb-12">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative overflow-hidden rounded-2xl border border-border/60 bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.1),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(14,165,233,0.08),_transparent_50%)]"
          />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <Globe2 className="size-3.5" />
                Opportunity discovery
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Ecosystem
              </h1>
              <p className="text-sm text-muted-foreground">
                Explore funding, hiring, hackathons & events, startup updates, and collaboration
                opportunities across the network.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setFiltersOpen(true)}
              >
                <Filter className="size-3.5" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="flex size-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <Link href="/ecosystem/new">
                  <Building2 className="size-3.5" />
                  Register venture
                </Link>
              </Button>
              {canPublishAnything && (
                <Button size="sm" className="gap-1.5" onClick={() => setCreateOpen(true)}>
                  <Plus className="size-3.5" />
                  Publish
                </Button>
              )}
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {[
              { label: 'Trending', value: sections.trending.length, icon: TrendingUp },
              { label: 'Opportunities', value: sections.opportunities.length, icon: Sparkles },
              { label: 'Funding', value: sections.funding.length, icon: Rocket },
              { label: 'Events', value: sections.events.length, icon: Globe2 },
            ].map((stat) => {
              const Icon = stat.icon
              return (
                <div
                  key={stat.label}
                  className="rounded-xl border border-border/50 bg-white/70 px-3 py-2.5 backdrop-blur-sm"
                >
                  <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
                    <Icon className="size-3.5" />
                    <span className="text-[11px]">{stat.label}</span>
                  </div>
                  <p className="text-lg font-semibold tabular-nums text-foreground sm:text-xl">
                    {loadingFeed ? '—' : stat.value}
                  </p>
                </div>
              )
            })}
          </div>
        </motion.section>

        {!canPublishAnything && (
          <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-secondary/25 p-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Lock className="size-4" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-sm font-semibold text-foreground">View & connect</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                As a <strong>{roleLabel(user?.role || '')}</strong>, you can browse, like, comment,
                message, and schedule. Publishing is for Founders, Executives, Investors, and
                Developers.
              </p>
            </div>
          </div>
        )}

        {/* Search + categories */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search opportunities, people, organizations…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 pl-10"
            />
          </div>
          <div
            className="flex gap-2 overflow-x-auto pb-1 scrollbar-none"
            role="tablist"
            aria-label="Ecosystem categories"
          >
            {FEED_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={feedCategory === cat.id}
                onClick={() => setFeedCategory(cat.id)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                  feedCategory === cat.id
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border/60 bg-white text-muted-foreground hover:border-primary/30 hover:text-foreground',
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Startup discovery strip */}
        {startups.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold tracking-tight">Startup discovery</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Registered ventures across the network
                </p>
              </div>
              <Link
                href="/ecosystem/new"
                className="text-xs font-medium text-primary hover:underline"
              >
                Add yours
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
              {startups.map((s) => (
                <Link
                  key={s.id}
                  href={`/ecosystem/${s.id}`}
                  className="w-56 shrink-0 rounded-xl border border-border/60 bg-card p-4 shadow-[var(--shadow-xs)] transition-all hover:border-primary/30 hover:shadow-sm"
                >
                  <p className="truncate text-sm font-semibold text-foreground">{s.name}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                    {s.description || 'No description yet'}
                  </p>
                  <p className="mt-2 text-[10px] text-muted-foreground">
                    {[s.industry, s.stage].filter(Boolean).join(' · ') || 'Venture'}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Feed */}
        {loadingFeed ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading ecosystem…
          </div>
        ) : filteredFeed.length === 0 ? (
          <EmptyState
            icon={Rocket}
            title="No showcases found"
            description="Try a different category or adjust your filters."
            action={
              canPublishAnything ? (
                <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
                  <Plus className="size-4" /> Publish first update
                </Button>
              ) : undefined
            }
          />
        ) : showDiscovery ? (
          <div className="space-y-8">
            <Section
              title="Trending"
              subtitle="High-engagement updates and opportunities"
              count={sections.trending.length}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {sections.trending.map((post, idx) => renderCard(post, idx))}
              </div>
            </Section>

            {sections.opportunities.length > 0 && (
              <Section
                title="Opportunities"
                subtitle="Jobs, internships, partnerships, and more"
                count={sections.opportunities.length}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {sections.opportunities.map((post, idx) => renderCard(post, idx))}
                </div>
              </Section>
            )}

            {sections.events.length > 0 && (
              <Section
                title="Events & hackathons"
                subtitle="Invitations and community gatherings"
                count={sections.events.length}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {sections.events.map((post, idx) => renderCard(post, idx))}
                </div>
              </Section>
            )}

            {sections.funding.length > 0 && (
              <Section
                title="Funding"
                subtitle="Rounds, interest, and investor momentum"
                count={sections.funding.length}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {sections.funding.map((post, idx) => renderCard(post, idx))}
                </div>
              </Section>
            )}

            {sections.hiring.length > 0 && (
              <Section
                title="Hiring"
                subtitle="Open roles and talent calls"
                count={sections.hiring.length}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {sections.hiring.map((post, idx) => renderCard(post, idx))}
                </div>
              </Section>
            )}

            {sections.launches.length > 0 && (
              <Section
                title="Product launches"
                subtitle="Releases and feature drops"
                count={sections.launches.length}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {sections.launches.map((post, idx) => renderCard(post, idx))}
                </div>
              </Section>
            )}

            {sections.updates.length > 0 && (
              <Section
                title="Startup updates"
                subtitle="Milestones and ecosystem narratives"
                count={sections.updates.length}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {sections.updates.map((post, idx) => renderCard(post, idx))}
                </div>
              </Section>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredFeed.map((post, idx) => renderCard(post, idx))}
          </div>
        )}

        {!loadingFeed && hasMore && (
          <div className="flex justify-center pt-2">
            <Button
              variant="outline"
              onClick={() => void fetchFeed(page + 1, true)}
              disabled={loadingMore}
              className="min-w-[140px]"
            >
              {loadingMore ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Loading…
                </>
              ) : (
                'Load more'
              )}
            </Button>
          </div>
        )}

        {!loadingFeed && filteredFeed.length > 0 && (
          <p className="text-center text-xs text-muted-foreground">
            Showing {filteredFeed.length} showcase{filteredFeed.length !== 1 ? 's' : ''}
            {activeFilterCount > 0 ? ' (filtered)' : ''}
          </p>
        )}
      </div>

      <EcosystemFilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(EMPTY_ECOSYSTEM_FILTERS)}
      />

      <EcosystemCreateModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        userRole={user?.role}
        onPublished={() => void fetchFeed(1, false)}
      />

      <EditPostModal
        post={editPostTarget}
        open={!!editPostTarget}
        onOpenChange={(open) => !open && setEditPostTarget(null)}
        onUpdated={() => void fetchFeed(1, false)}
      />

      <Dialog
        open={!!schedulingUser}
        onOpenChange={(open) => {
          if (!open) setSchedulingUser(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule meeting</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleScheduleMeeting} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">With</label>
              <Input value={schedulingUser?.name || ''} disabled />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Subject</label>
              <Input
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="Partnership discussion"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Agenda</label>
              <Textarea
                value={meetingDesc}
                onChange={(e) => setMeetingDesc(e.target.value)}
                placeholder="What would you like to discuss?"
                className="h-20 resize-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Format</label>
                <select
                  value={meetingType}
                  onChange={(e) => setMeetingType(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-xs outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option>Ecosystem Strategy Sync</option>
                  <option>Investor Briefing</option>
                  <option>Collaborator Sync</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Date & time</label>
                <input
                  type="datetime-local"
                  value={meetingTime}
                  onChange={(e) => setMeetingTime(e.target.value)}
                  required
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSchedulingUser(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submittingMeeting}>
                {submittingMeeting ? 'Scheduling…' : 'Schedule meeting'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
