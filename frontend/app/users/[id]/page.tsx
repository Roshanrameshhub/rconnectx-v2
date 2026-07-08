'use client'

import { use, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  MessageSquare,
  MapPin,
  ExternalLink,
  Github,
  Linkedin,
  Share2,
  Calendar,
  Users,
  FileText,
  Activity,
} from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { useUser } from '@/lib/hooks/api/use-users'
import { useCreateConversation } from '@/lib/hooks/api/use-messages'
import { useAuthStore } from '@/lib/store'
import { ConnectButton } from '@/components/social/connect-button'
import { ActionMenu } from '@/components/moderation/action-menu'
import { VerifiedBadge } from '@/components/social/verified-badge'
import { getVerifiedBadgeLabel } from '@/lib/constants/verification'
import { getInitials, roleLabel, formatTimeAgo } from '@/lib/utils/format'
import { formatLocation } from '@/lib/utils/location'
import { getProfileLink } from '@/lib/content-links'
import { usersAPI } from '@/services/api'
import { mapPostToFeedView, type FeedPostView } from '@/lib/mappers/posts'
import { LinkifiedText } from '@/components/content/linkified-text'
import {
  getOrganizationSectionTitle,
  getProfileHeadline,
  getPublicProfileUrl,
  getRoleDetailRows,
  getSocialLinks,
  parseExperience,
  formatExperiencePeriod,
} from '@/app/profile/utils'
import { openGmailCompose } from '@/app/network/email-actions'

interface ProfileStats {
  connections: number
  posts: number
  communities: number
  followers: number
  following: number
}

interface ActivityItem {
  id: string
  type: string
  title: string
  description?: string | null
  occurred_at: string
  link?: string | null
}

export default function PublicProfilePage({ params }: { params: Promise<{ id: string }> }) {
  useProtectedRoute()
  const { id } = use(params)
  const router = useRouter()
  const me = useAuthStore((s) => s.user)
  const { data: profile, isLoading } = useUser(id)
  const createConversation = useCreateConversation()
  const [stats, setStats] = useState<ProfileStats | null>(null)
  const [posts, setPosts] = useState<FeedPostView[]>([])
  const [activity, setActivity] = useState<ActivityItem[]>([])
  const [mutual, setMutual] = useState<{ id: string; name: string; avatar?: string }[]>([])
  const [loadingExtras, setLoadingExtras] = useState(true)

  useEffect(() => {
    if (!id) return
    setLoadingExtras(true)
    Promise.all([
      usersAPI.getStats(id).then((r) => setStats(r.data.stats)),
      usersAPI.getPosts(id, 1, 20).then((r) => {
        setPosts((r.data.posts ?? []).map(mapPostToFeedView))
      }),
      usersAPI.getActivity(id, 15).then((r) => setActivity(r.data.activity ?? [])),
      usersAPI.getMutualConnections(id).then((r) => setMutual(r.data.connections ?? [])).catch(() => setMutual([])),
    ])
      .catch(() => toast.error('Could not load full profile'))
      .finally(() => setLoadingExtras(false))
  }, [id])

  const handleMessage = async () => {
    try {
      const res = await createConversation.mutateAsync([id])
      const convId = res.data.conversation?.id
      router.push(convId ? `/messages?conversation=${convId}` : '/messages')
      toast.success('Conversation started')
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Could not start conversation')
    }
  }

  const handleShare = async () => {
    const url = getPublicProfileUrl(id)
    try {
      if (navigator.share) {
        await navigator.share({ title: `${profile?.name} on RConnectX`, url })
        return
      }
    } catch {
      /* copy fallback */
    }
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Profile link copied')
    } catch {
      toast.error('Could not copy link')
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <CardSkeleton count={2} />
      </AppShell>
    )
  }

  if (!profile) {
    return (
      <AppShell title="User not found">
        <Link href="/network" className="text-primary text-sm flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to Network
        </Link>
      </AppShell>
    )
  }

  const isOwn = me?.id === String(profile.id)
  const headline = getProfileHeadline(profile)
  const orgTitle = getOrganizationSectionTitle(profile.role)
  const detailRows = getRoleDetailRows(profile)
  const social = getSocialLinks(profile)
  const experience = parseExperience(profile.role_details as Parameters<typeof parseExperience>[0])

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <Link href="/network" className="text-sm text-muted-foreground flex items-center gap-1 hover:text-primary">
          <ArrowLeft className="w-4 h-4" /> Network
        </Link>

        <div className="glass-card overflow-hidden relative">
          <div className="h-28 bg-gradient-to-r from-primary/30 via-primary/10 to-background" />
          <div className="px-8 pb-8 -mt-12">
            {!isOwn && (
              <div className="absolute top-4 right-4">
                <ActionMenu
                  reportType="profile"
                  contentId={id}
                  copyLink={getProfileLink(id)}
                  reportLabel="Report User"
                />
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <Avatar className="w-24 h-24 border-4 border-background">
                <AvatarImage src={profile.avatar || undefined} />
                <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                  {getInitials(profile.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-bold flex flex-wrap items-center gap-2">
                  {profile.name}
                  <VerifiedBadge verified={profile.is_verified} variant="badge" label={getVerifiedBadgeLabel(profile.role)} />
                </h1>
                <p className="text-muted-foreground">{headline}</p>
                <p className="text-xs text-muted-foreground mt-1">{roleLabel(profile.role)}</p>
              </div>
            </div>

            {formatLocation(profile) && (
              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-4">
                <MapPin className="w-3.5 h-3.5" /> {formatLocation(profile)}
              </p>
            )}
            {profile.bio && (
              <p className="mt-4 text-muted-foreground whitespace-pre-wrap">
                <LinkifiedText text={profile.bio} />
              </p>
            )}

            {(profile.skills?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {(profile.skills ?? []).map((s: string) => (
                  <span key={s} className="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm">
                    {s}
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6 text-center">
              {[
                { label: 'Posts', value: stats?.posts ?? '—' },
                { label: 'Connections', value: stats?.connections ?? '—' },
                { label: 'Communities', value: stats?.communities ?? '—' },
                { label: 'Followers', value: stats?.followers ?? '—' },
                { label: 'Following', value: stats?.following ?? '—' },
              ].map((item) => (
                <div key={item.label} className="rounded-lg bg-secondary/30 px-2 py-3">
                  <p className="text-lg font-semibold text-foreground">{item.value}</p>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 mt-4">
              {social.github && (
                <a href={social.github} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary">
                  <Github className="w-5 h-5" />
                </a>
              )}
              {social.linkedin && (
                <a href={social.linkedin} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary">
                  <Linkedin className="w-5 h-5" />
                </a>
              )}
              {social.website && (
                <a href={social.website} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary">
                  <ExternalLink className="w-5 h-5" />
                </a>
              )}
            </div>

            <div className="flex flex-wrap gap-3 mt-6">
              {isOwn ? (
                <>
                  <Link href="/profile/complete">
                    <Button className="glow-primary">Edit Profile</Button>
                  </Link>
                  <Button variant="outline" onClick={() => void handleShare()}>
                    <Share2 className="w-4 h-4 mr-2" /> Share
                  </Button>
                </>
              ) : (
                <>
                  <ConnectButton userId={id} />
                  <Button variant="outline" onClick={handleMessage}>
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Message
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => router.push(`/sessions?action=schedule&targetId=${id}`)}
                  >
                    <Calendar className="w-4 h-4 mr-2" />
                    Schedule
                  </Button>
                  {profile.email && (
                    <Button variant="outline" onClick={() => openGmailCompose(profile.email!)}>
                      Email
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => void handleShare()}>
                    <Share2 className="w-4 h-4 mr-2" /> Share
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        {mutual.length > 0 && !isOwn && (
          <div className="glass-card p-6">
            <h2 className="font-semibold flex items-center gap-2 mb-3">
              <Users className="w-4 h-4" /> Mutual connections
            </h2>
            <div className="flex flex-wrap gap-3">
              {mutual.map((u) => (
                <Link key={u.id} href={`/users/${u.id}`} className="flex items-center gap-2 text-sm hover:text-primary">
                  <Avatar className="w-8 h-8">
                    <AvatarImage src={u.avatar} />
                    <AvatarFallback>{getInitials(u.name)}</AvatarFallback>
                  </Avatar>
                  {u.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        {detailRows.length > 0 && (
          <div className="glass-card p-6 space-y-4">
            <h2 className="font-semibold text-foreground">{orgTitle}</h2>
            {detailRows.map((row) => (
              <div key={row.label}>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{row.label}</p>
                <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">
                  <LinkifiedText text={row.value} />
                </p>
              </div>
            ))}
          </div>
        )}

        {experience.length > 0 && (
          <div className="glass-card p-6 space-y-4">
            <h2 className="font-semibold">Experience</h2>
            {experience.map((exp, i) => (
              <div key={`${exp.position}-${i}`} className="border-l-2 border-primary/30 pl-4">
                <p className="font-medium text-sm">{exp.position}</p>
                <p className="text-xs text-muted-foreground">{exp.company}</p>
                <p className="text-xs text-muted-foreground">{formatExperiencePeriod(exp)}</p>
              </div>
            ))}
          </div>
        )}

        <Tabs defaultValue="posts" className="glass-card p-6">
          <TabsList>
            <TabsTrigger value="posts" className="gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Posts
            </TabsTrigger>
            <TabsTrigger value="activity" className="gap-1.5">
              <Activity className="w-3.5 h-3.5" /> Recent activity
            </TabsTrigger>
          </TabsList>
          <TabsContent value="posts" className="mt-4 space-y-3">
            {loadingExtras && <CardSkeleton count={2} />}
            {!loadingExtras && posts.length === 0 && (
              <p className="text-sm text-muted-foreground">No posts yet.</p>
            )}
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/posts/${post.id}`}
                className="block rounded-lg border border-border/40 p-4 hover:border-primary/30 transition-colors"
              >
                <p className="text-sm whitespace-pre-wrap line-clamp-4">
                  <LinkifiedText text={post.content} />
                </p>
                <p className="text-xs text-muted-foreground mt-2">{post.time}</p>
              </Link>
            ))}
          </TabsContent>
          <TabsContent value="activity" className="mt-4 space-y-3">
            {loadingExtras && <CardSkeleton count={3} />}
            {!loadingExtras && activity.length === 0 && (
              <p className="text-sm text-muted-foreground">No recent activity.</p>
            )}
            {activity.map((item) => {
              const inner = (
                <>
                  <p className="text-sm font-medium">{item.title}</p>
                  {item.description && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">{formatTimeAgo(item.occurred_at)}</p>
                </>
              )
              return item.link ? (
                <Link
                  key={item.id}
                  href={item.link}
                  className="block rounded-lg border border-border/40 p-4 hover:border-primary/30"
                >
                  {inner}
                </Link>
              ) : (
                <div key={item.id} className="rounded-lg border border-border/40 p-4">
                  {inner}
                </div>
              )
            })}
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  )
}
