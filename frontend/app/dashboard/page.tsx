'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Check,
  MessageSquare,
  Calendar,
  Users,
  FileText,
  Send,
  Sparkles,
  Heart,
  UserPlus,
  ShieldCheck,
  Flame,
  Video,
  Bot,
  BookOpen,
  ArrowRight,
  Clock,
  Zap,
  School,
  Bug,
  Newspaper,
  TrendingUp,
  BarChart3,
} from 'lucide-react'
import { toast } from 'sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/app-shell'
import { AnnouncementsPanel } from '@/components/dashboard/announcements-panel'
import { HighlightsSection } from '@/components/dashboard/highlights-section'
import { PinnedPostsPanel } from '@/components/dashboard/pinned-posts-panel'
import { OfficialPostsPanel } from '@/components/dashboard/official-posts-panel'
import { TrendingOpportunitiesWidget } from '@/components/dashboard/trending-opportunities-widget'
import { TrendingSkillsWidget } from '@/components/dashboard/trending-skills-widget'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { ConnectButton } from '@/components/social/connect-button'
import { useAcceptConnection, useRejectConnection } from '@/lib/hooks/api/use-connections'
import { dashboardAPI, notificationsAPI, messagesAPI, connectionsAPI, usersAPI } from '@/services/api'
import { newsAPI } from '@/services/news-api'
import { useAuthStore } from '@/lib/store'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { useAuthHydrated } from '@/lib/hooks/use-auth-hydrated'
import { queryKeys } from '@/lib/query-keys'
import { mapPostToFeedView, type FeedPostView } from '@/lib/mappers/posts'
import { getInitials, formatTimeAgo, roleLabel } from '@/lib/utils/format'
import type { ApiDashboard, DashboardAnnouncement, DashboardActivityItem, ApiConnectionRequest, ApiUserRecommendation } from '@/lib/types/api'
import { mapConversations } from '@/lib/mappers/messages'
import { getMediaUrl } from '@/lib/config/api'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'

const DashboardAnalyticsChart = dynamic(
  () =>
    import('@/components/dashboard/analytics-chart').then((m) => m.DashboardAnalyticsChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-52 w-full animate-pulse rounded-xl bg-muted" aria-hidden />
    ),
  },
)

export default function DashboardPage() {
  useProtectedRoute()
  const hydrated = useAuthHydrated()
  const reduceMotion = useReducedMotion()
  const user = useAuthStore((s) => s.user)
  const token = useAuthStore((s) => s.token)
  const authReady = hydrated && !!token
  const queryClient = useQueryClient()
  const acceptConnection = useAcceptConnection()
  const rejectConnection = useRejectConnection()
  const [pinnedPanelOpen, setPinnedPanelOpen] = useState(false)
  const [officialPanelOpen, setOfficialPanelOpen] = useState(false)
  const [announcementsPanelOpen, setAnnouncementsPanelOpen] = useState(false)
  const [pinnedPosts, setPinnedPosts] = useState<FeedPostView[]>([])
  const [officialPosts, setOfficialPosts] = useState<FeedPostView[]>([])
  const [announcements, setAnnouncements] = useState<DashboardAnnouncement[]>([])
  const [activityExpanded, setActivityExpanded] = useState(true)
  const [topicsExpanded, setTopicsExpanded] = useState(true)

  const dashboardQuery = useQuery({
    queryKey: queryKeys.dashboard.main,
    queryFn: async () => {
      const { data } = await dashboardAPI.get()
      return data as ApiDashboard
    },
    enabled: authReady,
    staleTime: 1000 * 60 * 2,
    refetchOnMount: 'always',
  })

  const topicsQuery = useQuery({
    queryKey: ['news', 'trending-topics'],
    queryFn: async () => {
      const { data } = await newsAPI.getTrendingTopics()
      return data.topics ?? []
    },
    staleTime: 1000 * 60 * 5,
  })

  const techNewsQuery = useQuery({
    queryKey: ['news', 'tech', 'latest'],
    queryFn: async () => {
      const { data } = await newsAPI.getTrending(5)
      return data.articles ?? []
    },
    staleTime: 1000 * 60 * 5,
  })

  const startupNewsQuery = useQuery({
    queryKey: ['news', 'startups', 'latest'],
    queryFn: async () => {
      const { data } = await newsAPI.getStartupNews(5)
      return data.articles ?? []
    },
    staleTime: 1000 * 60 * 5,
  })

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'preview'],
    queryFn: async () => {
      const { data } = await notificationsAPI.getAll()
      return (data.notifications ?? []) as Array<Record<string, unknown>>
    },
    staleTime: 1000 * 60 * 3,
  })

  const conversationsQuery = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const { data } = await messagesAPI.getConversations()
      return mapConversations(data.conversations ?? [], user?.id ?? '')
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 3,
  })

  const meetingsQuery = useQuery({
    queryKey: ['live-sessions'],
    queryFn: async () => {
      if (!user?.id) return []
      const res = await fetch(`/api/sessions?userId=${user.id}`)
      const data = await res.json()
      return (data.data || []) as Array<{
        id?: string
        _id?: string
        title?: string
        name?: string
        startTime?: string
        scheduledAt?: string
        status?: string
      }>
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 3,
  })

  const connectionRequestsQuery = useQuery({
    queryKey: ['connections', 'received'],
    queryFn: async () => {
      const { data } = await connectionsAPI.received()
      return (data.connections ?? []) as ApiConnectionRequest[]
    },
    enabled: authReady,
    staleTime: 1000 * 60 * 3,
  })

  const streakQuery = useQuery({
    queryKey: ['users', 'streak'],
    queryFn: async () => {
      const { data } = await usersAPI.streak()
      return data as { current_streak: number; longest_streak: number }
    },
    enabled: authReady,
    staleTime: 1000 * 60,
  })

  const dashboard = dashboardQuery.data
  const topics = topicsQuery.data || []
  const techNews = techNewsQuery.data || []
  const startupNews = startupNewsQuery.data || []
  const notifications = notificationsQuery.data || []
  const conversations = conversationsQuery.data || []
  const meetings = meetingsQuery.data || []
  const connectionRequests = connectionRequestsQuery.data || []

  const recentActivity = dashboard?.recent_activity ?? []
  const recommendations = dashboard?.recommendations ?? []
  const newsPreview = (techNews.length ? techNews : startupNews).slice(0, 4)

  const activityIcon = (type: string) => {
    switch (type) {
      case 'post_created':
        return FileText
      case 'post_liked':
        return Heart
      case 'comment_added':
        return MessageSquare
      case 'connection_sent':
        return Send
      case 'connection_accepted':
        return UserPlus
      case 'verification_submitted':
        return ShieldCheck
      case 'meeting_scheduled':
        return Calendar
      case 'referral_joined':
        return Users
      default:
        return Check
    }
  }

  const pinnedCount = dashboard?.pinned_posts?.length ?? 0
  const officialCount = dashboard?.official_posts?.length ?? 0
  const announcementsCount = dashboard?.announcements?.length ?? 0

  useEffect(() => {
    setPinnedPosts(dashboard?.pinned_posts?.map(mapPostToFeedView) ?? [])
    setOfficialPosts(dashboard?.official_posts?.map(mapPostToFeedView) ?? [])
    setAnnouncements(dashboard?.announcements ?? [])
  }, [dashboard?.pinned_posts, dashboard?.official_posts, dashboard?.announcements])

  const handleAnnouncementClick = (ann: DashboardAnnouncement) => {
    void dashboardAPI.trackAnnouncementClick(ann.id).catch(() => {})
    if (ann.cta_url) window.open(ann.cta_url, '_blank', 'noopener,noreferrer')
  }

  const handleDismissAnnouncement = async (ann: DashboardAnnouncement) => {
    try {
      await dashboardAPI.dismissAnnouncement(ann.id)
      setAnnouncements((prev) => prev.filter((item) => item.id !== ann.id))
      await dashboardQuery.refetch()
      toast.success('Announcement dismissed')
    } catch {
      toast.error('Could not dismiss announcement')
    }
  }

  const profileProgress = useMemo(() => {
    if (!user) return 0
    const completed = [user.bio, user.skills?.length, user.avatar, user.email].filter(Boolean).length
    return Math.min(100, Math.round((completed / 4) * 100))
  }, [user])

  const unreadConversations = useMemo(
    () => conversations.filter((conv) => conv.unread > 0),
    [conversations],
  )

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read_status).length,
    [notifications],
  )

  const chartData = useMemo(
    () => [
      { name: 'Connections', value: dashboard?.stats.connections_count ?? 0, fill: '#4f46e5' },
      { name: 'Communities', value: dashboard?.stats.communities_count ?? 0, fill: '#0ea5e9' },
      { name: 'Posts', value: dashboard?.stats.posts_count ?? 0, fill: '#8b5cf6' },
      { name: 'Alerts', value: dashboard?.stats.unread_notifications ?? 0, fill: '#f59e0b' },
    ],
    [dashboard?.stats],
  )

  const upcomingSessions = useMemo(() => {
    return [...meetings]
      .sort((a, b) => {
        const ta = new Date(a.startTime || a.scheduledAt || 0).getTime()
        const tb = new Date(b.startTime || b.scheduledAt || 0).getTime()
        return ta - tb
      })
      .slice(0, 4)
  }, [meetings])

  const aiInsights = useMemo(() => {
    const insights: { title: string; detail: string; href: string }[] = []
    if (profileProgress < 100) {
      insights.push({
        title: 'Strengthen your profile',
        detail: `Your profile is ${profileProgress}% complete. Add bio, skills, and a photo to rank higher.`,
        href: '/profile',
      })
    }
    if ((streakQuery.data?.current_streak ?? user?.current_streak ?? 0) > 0) {
      insights.push({
        title: 'Keep your streak alive',
        detail: `You’re on a ${streakQuery.data?.current_streak ?? user?.current_streak} day streak. Check in tomorrow.`,
        href: '/feed',
      })
    }
    if (recommendations.length > 0) {
      insights.push({
        title: 'Grow your network',
        detail: `${recommendations.length} people match your interests. Connect to unlock collaborations.`,
        href: '/network',
      })
    }
    if (connectionRequests.length > 0) {
      insights.push({
        title: 'Pending requests',
        detail: `You have ${connectionRequests.length} connection request${connectionRequests.length === 1 ? '' : 's'} waiting.`,
        href: '/network/requests',
      })
    }
    if (insights.length === 0) {
      insights.push({
        title: 'Explore AI Hub',
        detail: 'Ask homework questions, brainstorm founder ideas, or sharpen your career path.',
        href: '/ai-helper',
      })
    }
    return insights.slice(0, 3)
  }, [
    profileProgress,
    streakQuery.data?.current_streak,
    user?.current_streak,
    recommendations.length,
    connectionRequests.length,
  ])

  const handleAcceptRequest = async (requestId: string) => {
    try {
      await acceptConnection.mutateAsync(requestId)
      toast.success('Connection accepted')
      await connectionRequestsQuery.refetch()
      await queryClient.invalidateQueries({ queryKey: ['connections'] })
    } catch {
      toast.error('Could not accept request')
    }
  }

  const handleDeclineRequest = async (requestId: string) => {
    try {
      await rejectConnection.mutateAsync(requestId)
      toast.success('Request declined')
      await connectionRequestsQuery.refetch()
    } catch {
      toast.error('Could not decline request')
    }
  }

  const quickAccessItems = [
    {
      title: 'School System',
      description: 'Classrooms & homework',
      icon: School,
      href: '/school',
      tint: 'bg-sky-50 text-sky-700 border-sky-100',
    },
    {
      title: 'Live Meetings',
      description: 'Host or join sessions',
      icon: Video,
      href: '/meetings',
      tint: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    },
    {
      title: 'AI Hub',
      description: 'Study & founder help',
      icon: Bot,
      href: '/ai-helper',
      tint: 'bg-violet-50 text-violet-700 border-violet-100',
    },
    {
      title: 'Dictionary',
      description: 'Definitions & examples',
      icon: BookOpen,
      href: '/dictionary',
      tint: 'bg-amber-50 text-amber-700 border-amber-100',
    },
    {
      title: 'Bug Tracker',
      description: 'Report platform issues',
      icon: Bug,
      href: '/bugs',
      tint: 'bg-rose-50 text-rose-700 border-rose-100',
    },
  ]

  const firstName = user?.name?.split(' ')[0] || 'Founder'
  const greetingHour = new Date().getHours()
  const greeting =
    greetingHour < 12 ? 'Good morning' : greetingHour < 18 ? 'Good afternoon' : 'Good evening'

  const fadeUp = reduceMotion
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 } }
    : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 } }
  const stagger = reduceMotion
    ? { animate: { transition: { staggerChildren: 0 } } }
    : { animate: { transition: { staggerChildren: 0.06 } } }

  return (
    <AppShell>
      <motion.div
        className="max-w-7xl mx-auto space-y-8"
        variants={stagger}
        initial="initial"
        animate="animate"
      >
        {/* Hero */}
        <motion.section
          variants={fadeUp}
          className="relative overflow-hidden rounded-[24px] border border-border bg-card shadow-card"
        >
          <div className="absolute inset-0 mesh-gradient opacity-90 pointer-events-none" />
          <div className="relative p-6 sm:p-8 lg:p-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-3">
                <Badge variant="secondary" className="rounded-full">
                  Command Center
                </Badge>
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                  {greeting}, {firstName}.
                </h1>
                <p className="text-muted-foreground text-base leading-relaxed max-w-xl">
                  Your network, sessions, and AI tools in one place. Stay sharp, ship faster, and
                  grow with the ecosystem.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1.5 text-sm shadow-xs">
                    <Flame className="w-4 h-4 text-amber-500" />
                    <span className="font-semibold tabular-nums">
                      {streakQuery.data?.current_streak ?? user?.current_streak ?? 0}
                    </span>
                    <span className="text-muted-foreground">day streak</span>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1.5 text-sm shadow-xs">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    <span className="font-semibold tabular-nums">{profileProgress}%</span>
                    <span className="text-muted-foreground">profile</span>
                  </div>
                  {unreadConversations.length > 0 && (
                    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1.5 text-sm shadow-xs">
                      <MessageSquare className="w-4 h-4 text-sky-600" />
                      <span className="font-semibold tabular-nums">{unreadConversations.length}</span>
                      <span className="text-muted-foreground">unread chats</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <Button asChild className="rounded-[14px]">
                  <Link href="/network">
                    Search network
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
                <Button variant="outline" asChild className="rounded-[14px] bg-card/80">
                  <Link href="/network/requests">Review requests</Link>
                </Button>
                <Button variant="ghost" asChild className="rounded-[14px]">
                  <Link href="/ai-helper">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    AI Hub
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </motion.section>

        <motion.div variants={fadeUp}>
          <HighlightsSection
            pinnedCount={pinnedCount}
            officialCount={officialCount}
            announcementsCount={announcementsCount}
            onOpenPinned={() => setPinnedPanelOpen(true)}
            onOpenOfficial={() => setOfficialPanelOpen(true)}
            onOpenAnnouncements={() => setAnnouncementsPanelOpen(true)}
          />
        </motion.div>

        {/* Analytics */}
        <motion.section variants={fadeUp} className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="rounded-[20px] border border-border bg-card p-5 sm:p-6 shadow-card">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" />
                  <h2 className="text-lg font-semibold tracking-tight">Network analytics</h2>
                </div>
                <p className="text-sm text-muted-foreground mt-1">Live snapshot of your platform activity</p>
              </div>
            </div>
            <div className="h-52 w-full">
              <DashboardAnalyticsChart data={chartData} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              {
                label: 'Connections',
                value: dashboard?.stats.connections_count ?? 0,
                href: '/connections',
                icon: Users,
                color: 'text-indigo-600 bg-indigo-50',
              },
              {
                label: 'Communities',
                value: dashboard?.stats.communities_count ?? 0,
                href: '/community',
                icon: Users,
                color: 'text-sky-600 bg-sky-50',
              },
              {
                label: 'Posts',
                value: dashboard?.stats.posts_count ?? 0,
                href: '/feed',
                icon: FileText,
                color: 'text-violet-600 bg-violet-50',
              },
              {
                label: 'Unread alerts',
                value: dashboard?.stats.unread_notifications ?? unreadNotifications,
                href: '/notifications',
                icon: MessageSquare,
                color: 'text-amber-600 bg-amber-50',
              },
            ].map((stat) => (
              <Link
                key={stat.label}
                href={stat.href}
                className="rounded-[20px] border border-border bg-card p-4 shadow-card hover:shadow-md transition-all group"
              >
                <div className={cn('w-9 h-9 rounded-[12px] flex items-center justify-center mb-3', stat.color)}>
                  <stat.icon className="w-4 h-4" />
                </div>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-semibold tracking-tight mt-1 tabular-nums group-hover:text-primary transition-colors">
                  {stat.value}
                </p>
              </Link>
            ))}
            <div className="col-span-2 rounded-[20px] border border-border bg-card p-4 shadow-card">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium">Profile progress</p>
                <span className="text-sm font-semibold tabular-nums">{profileProgress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <motion.div
                  className="h-full rounded-full bg-primary"
                  initial={{ width: 0 }}
                  animate={{ width: `${profileProgress}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
              </div>
              <Button variant="link" className="p-0 h-auto mt-2 text-xs" asChild>
                <Link href="/profile">Complete profile →</Link>
              </Button>
            </div>
          </div>
        </motion.section>

        {/* Quick actions */}
        <motion.section variants={fadeUp}>
          <div className="flex items-end justify-between mb-4 gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Quick actions</h2>
              <p className="text-sm text-muted-foreground">Jump into tools you use every day</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {quickAccessItems.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group rounded-[20px] border border-border bg-card p-4 shadow-card hover:shadow-md transition-all"
              >
                <div className={cn('w-10 h-10 rounded-[12px] border flex items-center justify-center mb-3', item.tint)}>
                  <item.icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-sm tracking-tight group-hover:text-primary transition-colors">
                  {item.title}
                </h3>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                <div className="flex items-center gap-1 mt-3 text-xs font-medium text-primary">
                  Open
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </motion.section>

        {/* Activity + AI + Recommendations */}
        <motion.section variants={fadeUp} className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <div className="rounded-[20px] border border-border bg-card p-5 sm:p-6 shadow-card">
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-primary" />
                  <h2 className="text-lg font-semibold tracking-tight">Recent activity</h2>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {recentActivity.length} event{recentActivity.length === 1 ? '' : 's'} across your network
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setActivityExpanded((v) => !v)}>
                {activityExpanded ? 'Collapse' : 'Expand'}
              </Button>
            </div>

            {dashboardQuery.isLoading && <CardSkeleton count={3} />}
            {dashboardQuery.isError && (
              <div className="text-center py-8">
                <p className="text-sm text-destructive">Could not load recent activity.</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void dashboardQuery.refetch()}>
                  Retry
                </Button>
              </div>
            )}

            {activityExpanded && !dashboardQuery.isLoading && !dashboardQuery.isError && (
              <div className="relative space-y-0">
                {recentActivity.length === 0 && (
                  <p className="text-sm text-muted-foreground py-6 text-center">No recent activity yet.</p>
                )}
                {recentActivity.map((item: DashboardActivityItem, index) => {
                  const Icon = activityIcon(item.type)
                  const row = (
                    <div className="relative flex gap-4 pl-2 py-3">
                      {index < recentActivity.length - 1 && (
                        <span className="absolute left-[22px] top-11 bottom-0 w-px bg-border" />
                      )}
                      <div className="w-9 h-9 rounded-full bg-primary/10 border border-primary/15 flex items-center justify-center shrink-0 z-[1]">
                        <Icon className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1 rounded-[14px] border border-border/70 bg-muted/30 px-3.5 py-3 hover:border-primary/25 transition-colors">
                        <p className="font-semibold text-sm tracking-tight">{item.title}</p>
                        {item.description && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                        )}
                        <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTimeAgo(item.occurred_at)}
                        </p>
                      </div>
                    </div>
                  )
                  return item.link ? (
                    <Link key={item.id} href={item.link} className="block">
                      {row}
                    </Link>
                  ) : (
                    <div key={item.id}>{row}</div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {/* AI insights */}
            <div className="rounded-[20px] border border-border bg-card p-5 shadow-card overflow-hidden relative">
              <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-violet-500/10 blur-2xl pointer-events-none" />
              <div className="flex items-center gap-2 mb-1 relative">
                <Sparkles className="w-4 h-4 text-violet-600" />
                <h2 className="text-lg font-semibold tracking-tight">AI insights</h2>
              </div>
              <p className="text-sm text-muted-foreground mb-4 relative">
                Personalized next steps from your activity
              </p>
              <div className="space-y-2.5 relative">
                {aiInsights.map((insight) => (
                  <Link
                    key={insight.title}
                    href={insight.href}
                    className="block rounded-[14px] border border-border bg-muted/40 hover:bg-violet-50/60 hover:border-violet-200 p-3 transition-colors"
                  >
                    <p className="text-sm font-semibold tracking-tight">{insight.title}</p>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{insight.detail}</p>
                  </Link>
                ))}
              </div>
            </div>

            {/* Recommended connections */}
            <div className="rounded-[20px] border border-border bg-card p-5 shadow-card">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <h2 className="text-base font-semibold tracking-tight">Recommended</h2>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {recommendations.length} suggestion{recommendations.length === 1 ? '' : 's'}
                  </p>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/network">View all</Link>
                </Button>
              </div>

              {dashboardQuery.isLoading && <CardSkeleton count={2} />}
              {dashboardQuery.isError && (
                <div className="text-center py-3">
                  <p className="text-sm text-destructive">Could not load recommendations.</p>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => void dashboardQuery.refetch()}>
                    Retry
                  </Button>
                </div>
              )}
              {!dashboardQuery.isLoading && !dashboardQuery.isError && recommendations.length === 0 && (
                <p className="text-sm text-muted-foreground">No recommendations available yet.</p>
              )}
              <div className="space-y-3">
                {recommendations.slice(0, 4).map((rec: ApiUserRecommendation) => (
                  <div
                    key={rec.id}
                    className="flex items-center gap-3 rounded-[14px] border border-border/70 p-2.5 hover:bg-muted/40 transition-colors"
                  >
                    <Link href={`/users/${rec.id}`} className="shrink-0">
                      <Avatar className="w-10 h-10 ring-2 ring-border">
                        <AvatarImage src={getMediaUrl(rec.avatar)} />
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                          {getInitials(rec.name)}
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/users/${rec.id}`} className="text-sm font-semibold tracking-tight hover:text-primary truncate block">
                        {rec.name}
                      </Link>
                      <p className="text-xs text-muted-foreground truncate">
                        {rec.match || roleLabel(rec.role) || 'Member'}
                      </p>
                    </div>
                    <ConnectButton userId={String(rec.id)} size="sm" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.section>

        {/* Requests + Sessions */}
        <motion.section variants={fadeUp} className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[20px] border border-border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-primary" />
                  <h2 className="text-base font-semibold tracking-tight">Connection requests</h2>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{connectionRequests.length} pending</p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/network/requests">Review</Link>
              </Button>
            </div>
            {connectionRequestsQuery.isLoading && <CardSkeleton count={2} />}
            {!connectionRequestsQuery.isLoading && connectionRequests.length === 0 && (
              <p className="text-sm text-muted-foreground py-4">No pending requests.</p>
            )}
            <div className="space-y-3">
              {connectionRequests.slice(0, 4).map((req) => {
                const sender = req.sender
                return (
                  <div
                    key={req.id}
                    className="flex items-center gap-3 rounded-[14px] border border-border/70 p-2.5"
                  >
                    <Avatar className="w-9 h-9">
                      <AvatarImage src={getMediaUrl(sender?.avatar)} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">
                        {getInitials(sender?.name || 'U')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{sender?.name || 'Unknown'}</p>
                      <p className="text-[11px] text-muted-foreground">{formatTimeAgo(req.created_at)}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        className="h-8"
                        disabled={acceptConnection.isPending}
                        onClick={() => void handleAcceptRequest(req.id)}
                      >
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8"
                        disabled={rejectConnection.isPending}
                        onClick={() => void handleDeclineRequest(req.id)}
                      >
                        Decline
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="rounded-[20px] border border-border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-primary" />
                  <h2 className="text-base font-semibold tracking-tight">Upcoming sessions</h2>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {upcomingSessions.length} scheduled
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/sessions">All sessions</Link>
              </Button>
            </div>
            {meetingsQuery.isLoading && <CardSkeleton count={2} />}
            {!meetingsQuery.isLoading && upcomingSessions.length === 0 && (
              <div className="py-6 text-center">
                <p className="text-sm text-muted-foreground mb-3">No upcoming sessions.</p>
                <Button size="sm" asChild>
                  <Link href="/sessions">Browse sessions</Link>
                </Button>
              </div>
            )}
            <div className="space-y-2.5">
              {upcomingSessions.map((session) => {
                const id = String(session.id || session._id || '')
                const title = session.title || session.name || 'Untitled session'
                const when = session.startTime || session.scheduledAt
                return (
                  <Link
                    key={id || title}
                    href="/sessions"
                    className="flex items-center gap-3 rounded-[14px] border border-border/70 p-3 hover:bg-muted/40 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-[12px] bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <Video className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {when ? formatTimeAgo(when) : session.status || 'Scheduled'}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground" />
                  </Link>
                )
              })}
            </div>
          </div>
        </motion.section>

        <motion.div variants={fadeUp}>
          <TrendingOpportunitiesWidget />
        </motion.div>

        {/* News + Topics + Skills */}
        <motion.section variants={fadeUp} className="grid gap-6 md:grid-cols-3">
          <div className="rounded-[20px] border border-border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-primary" />
                <h2 className="text-base font-semibold tracking-tight">Tech news</h2>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/news">Read</Link>
              </Button>
            </div>
            {newsPreview.length === 0 ? (
              <p className="text-sm text-muted-foreground">No news available.</p>
            ) : (
              <ul className="space-y-3">
                {newsPreview.map((article: { id?: string; title?: string; url?: string; source?: { name?: string } }, i) => (
                  <li key={article.id || article.url || i}>
                    <a
                      href={article.url || '/news'}
                      target={article.url ? '_blank' : undefined}
                      rel={article.url ? 'noopener noreferrer' : undefined}
                      className="block group"
                    >
                      <p className="text-sm font-medium leading-snug group-hover:text-primary transition-colors line-clamp-2">
                        {article.title || 'Untitled article'}
                      </p>
                      {article.source?.name && (
                        <p className="text-[11px] text-muted-foreground mt-1">{article.source.name}</p>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-center gap-2 text-xs text-muted-foreground pt-4 mt-2 border-t border-border">
              <Clock className="w-3.5 h-3.5" />
              Curated from latest feeds
            </div>
          </div>

          <div className="rounded-[20px] border border-border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-sky-600" />
                <h2 className="text-base font-semibold tracking-tight">Trending topics</h2>
              </div>
              <Button variant="outline" size="sm" onClick={() => setTopicsExpanded((v) => !v)}>
                {topicsExpanded ? 'Hide' : 'Explore'}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mb-3">
              {topicsQuery.isLoading ? 'Loading…' : `${topics.length} trending topic${topics.length === 1 ? '' : 's'}`}
            </p>
            {topicsExpanded && (
              <div className="flex flex-wrap gap-2">
                {topicsQuery.isLoading && <p className="text-sm text-muted-foreground">Loading topics...</p>}
                {!topicsQuery.isLoading && topics.length === 0 && (
                  <p className="text-sm text-muted-foreground">No trending topics available.</p>
                )}
                {topics.slice(0, 10).map((topic: { id: string; name: string }) => (
                  <Link
                    key={topic.id}
                    href={`/topics/${encodeURIComponent(topic.id)}`}
                    className="px-3 py-1.5 rounded-full border border-border bg-muted/50 text-sm hover:bg-primary/10 hover:border-primary/25 hover:text-primary transition-colors"
                  >
                    #{topic.name.replace(/\s+/g, '')}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <TrendingSkillsWidget />
        </motion.section>
      </motion.div>

      <PinnedPostsPanel
        open={pinnedPanelOpen}
        onOpenChange={setPinnedPanelOpen}
        posts={pinnedPosts}
        onPostsChange={setPinnedPosts}
      />
      <OfficialPostsPanel
        open={officialPanelOpen}
        onOpenChange={setOfficialPanelOpen}
        posts={officialPosts}
        onPostsChange={setOfficialPosts}
      />
      <AnnouncementsPanel
        open={announcementsPanelOpen}
        onOpenChange={setAnnouncementsPanelOpen}
        announcements={announcements}
        onDismiss={(ann) => void handleDismissAnnouncement(ann)}
        onCtaClick={handleAnnouncementClick}
      />
    </AppShell>
  )
}
