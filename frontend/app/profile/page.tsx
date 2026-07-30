'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import {
  MapPin,
  Calendar,
  Link2,
  Github,
  Linkedin,
  ExternalLink,
  Edit,
  ShieldCheck,
  Share2,
  Code,
  Heart,
  MessageCircle,
  Briefcase,
  Users,
  Sparkles,
  Trophy,
  Flame,
  ArrowRight,
  Loader2,
  Award,
  Layers,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AppShell } from '@/components/layout/app-shell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { authAPI, dashboardAPI, postsAPI, usersAPI } from '@/services/api'
import { improveProfileDraft, PROFILE_IMPROVE_TIPS } from '@/services/ai-profile'
import type { ApiUser } from '@/lib/types/api'
import { useAuthStore } from '@/lib/store'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { mapPostToFeedView, type FeedPostView } from '@/lib/mappers/posts'
import { getInitials, roleLabel } from '@/lib/utils/format'
import { formatLocation } from '@/lib/utils/location'
import { normalizeGitHub } from '@/lib/utils/links'
import { getMediaUrl } from '@/lib/config/api'
import { VerifiedBadge } from '@/components/social/verified-badge'
import { getVerifiedBadgeLabel } from '@/lib/constants/verification'
import { ProfileShareModal, shareProfileLink } from '@/components/profile/profile-share-modal'
import { LinkifiedText } from '@/components/content/linkified-text'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import {
  getOrganizationSectionTitle,
  getProfileHeadline,
  getPublicProfileUrl,
  getRoleDetailRows,
  getSocialLinks,
  parseExperience,
  formatExperiencePeriod,
  type ProfileRoleDetails,
} from './utils'

function skillLevel(index: number, total: number): number {
  // Visual matrix weight — not a backend skill score
  const base = 55 + ((total - index) / Math.max(total, 1)) * 40
  return Math.min(98, Math.round(base))
}

export default function ProfilePage() {
  useProtectedRoute()
  const storeUser = useAuthStore((s) => s.user)
  const [profile, setProfile] = useState<ApiUser | null>(null)
  const [userPosts, setUserPosts] = useState<FeedPostView[]>([])
  const [shareOpen, setShareOpen] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiTips, setAiTips] = useState<string[]>(PROFILE_IMPROVE_TIPS)
  const [aiBioSuggestion, setAiBioSuggestion] = useState<string | null>(null)
  const [streak, setStreak] = useState({ current: 0, longest: 0 })
  const [profileStats, setProfileStats] = useState({
    connections: 0,
    posts: 0,
    communities: 0,
    reactions: 0,
    comments: 0,
  })

  useEffect(() => {
    authAPI.me().then((res) => setProfile(res.data.user)).catch(() => setProfile(null))
    dashboardAPI
      .get()
      .then((res) => {
        setProfileStats({
          connections: res.data.stats.connections_count,
          posts: res.data.stats.posts_count,
          communities: res.data.stats.communities_count,
          reactions: 0,
          comments: 0,
        })
      })
      .catch(() =>
        setProfileStats({ connections: 0, posts: 0, communities: 0, reactions: 0, comments: 0 }),
      )
    usersAPI
      .streak()
      .then((res) => {
        const data = res.data as { current_streak?: number; longest_streak?: number }
        setStreak({
          current: data.current_streak ?? 0,
          longest: data.longest_streak ?? 0,
        })
      })
      .catch(() => setStreak({ current: 0, longest: 0 }))
    postsAPI
      .getFeed(1, 50)
      .then((res) => {
        const uid = storeUser?.id
        const raw = res.data.posts || []
        const mine = uid
          ? raw.filter((p: { author: { id: string } }) => String(p.author.id) === String(uid))
          : raw
        setUserPosts(mine.map(mapPostToFeedView))
        const reactions = mine.reduce(
          (sum: number, p: { likes_count?: number }) => sum + (p.likes_count || 0),
          0,
        )
        const comments = mine.reduce(
          (sum: number, p: { comments_count?: number }) => sum + (p.comments_count || 0),
          0,
        )
        setProfileStats((prev) => ({ ...prev, reactions, comments }))
      })
      .catch(() => setUserPosts([]))
  }, [storeUser?.id])

  const displayName = profile?.name || storeUser?.name || 'User'
  const displayRole = profile ? roleLabel(profile.role) : storeUser ? roleLabel(storeUser.role) : ''
  const headline = profile ? getProfileHeadline(profile) : ''
  const userRole = profile?.role || storeUser?.role || ''
  const orgSectionTitle = getOrganizationSectionTitle(userRole)
  const roleDetailRows = profile ? getRoleDetailRows(profile) : []
  const experience = profile
    ? parseExperience(profile.role_details as ProfileRoleDetails | null | undefined)
    : []
  const social = profile ? getSocialLinks(profile) : { github: '', linkedin: '', website: '' }
  const bannerUrl = String(
    (profile?.role_details as Record<string, unknown> | undefined)?.banner_url || '',
  )
  const skills = profile?.skills || storeUser?.skills || []
  const avatarSrc = getMediaUrl(profile?.avatar || storeUser?.avatar || '')

  const projects = useMemo(() => {
    const rd = (profile?.role_details || {}) as ProfileRoleDetails
    const raw = rd.projects
    if (Array.isArray(raw)) {
      return raw
        .map((item, index) => {
          const p = item as Record<string, unknown>
          return {
            id: String(p.id || `proj_${index}`),
            title: String(p.title || p.name || 'Project'),
            description: String(p.description || ''),
            url: String(p.url || p.link || ''),
            tags: Array.isArray(p.tags) ? (p.tags as string[]).map(String) : [],
          }
        })
        .filter((p) => p.title)
    }
    // Derive lightweight project cards from experience when no projects field exists
    return experience.slice(0, 4).map((exp) => ({
      id: exp.id,
      title: exp.position || exp.company,
      description: exp.description || `${exp.company} · ${formatExperiencePeriod(exp)}`,
      url: '',
      tags: exp.current ? ['Current'] : [],
    }))
  }, [profile?.role_details, experience])

  const profileCompleteness = useMemo(() => {
    const checks = [
      Boolean(profile?.bio || storeUser?.bio),
      skills.length > 0,
      Boolean(profile?.avatar || storeUser?.avatar),
      Boolean(social.github || social.linkedin || social.website),
      experience.length > 0,
      Boolean(profile?.is_verified),
    ]
    return Math.round((checks.filter(Boolean).length / checks.length) * 100)
  }, [profile, storeUser, skills.length, social, experience.length])

  const achievements = [
    {
      icon: Flame,
      label: 'Current streak',
      value: `${streak.current || storeUser?.current_streak || 0} days`,
      tint: 'bg-amber-50 text-amber-700 border-amber-100',
    },
    {
      icon: Trophy,
      label: 'Longest streak',
      value: `${streak.longest || storeUser?.longest_streak || 0} days`,
      tint: 'bg-violet-50 text-violet-700 border-violet-100',
    },
    {
      icon: Award,
      label: 'Verification',
      value: profile?.is_verified ? 'Verified' : 'Pending',
      tint: profile?.is_verified
        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
        : 'bg-slate-50 text-slate-600 border-slate-100',
    },
    {
      icon: Heart,
      label: 'Reactions earned',
      value: String(profileStats.reactions),
      tint: 'bg-rose-50 text-rose-700 border-rose-100',
    },
  ]

  const handleShareProfile = async () => {
    const uid = profile?.id || storeUser?.id
    if (!uid) return
    const url = getPublicProfileUrl(String(uid))
    const result = await shareProfileLink(displayName, url)
    if (result === 'modal') {
      setShareOpen(true)
    }
  }

  const handleAiImprove = async () => {
    setAiLoading(true)
    try {
      const result = await improveProfileDraft({
        bio: profile?.bio || storeUser?.bio || '',
        skills,
        role: userRole,
        headline,
      })
      if (result.tips?.length) setAiTips(result.tips)
      if (result.bio_suggestion) setAiBioSuggestion(result.bio_suggestion)
      toast.success('AI suggestions ready')
    } catch {
      // TODO: Remove once POST /api/ai/improve-profile exists
      setAiTips(PROFILE_IMPROVE_TIPS)
      setAiBioSuggestion(null)
      toast.message('AI profile coach', {
        description: 'UI is ready. Backend endpoint /api/ai/improve-profile is not connected yet.',
      })
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <AppShell mainClassName="p-0">
      <ProfileShareModal
        open={shareOpen}
        onOpenChange={setShareOpen}
        name={displayName}
        url={getPublicProfileUrl(String(profile?.id || storeUser?.id || ''))}
      />

      {/* Cover */}
      <div className="relative">
        <div
          className="h-44 sm:h-56 md:h-64 relative bg-cover bg-center"
          style={
            bannerUrl
              ? { backgroundImage: `url(${getMediaUrl(bannerUrl)})` }
              : undefined
          }
        >
          {!bannerUrl && <div className="absolute inset-0 mesh-gradient" />}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent" />
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="relative -mt-16 sm:-mt-20 pb-6">
            <div className="flex flex-col lg:flex-row lg:items-end gap-5 lg:gap-8">
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.35 }}
              >
                <Avatar className="w-28 h-28 sm:w-36 sm:h-36 ring-4 ring-background shadow-lg">
                  <AvatarImage src={avatarSrc} />
                  <AvatarFallback className="bg-primary text-primary-foreground text-3xl sm:text-4xl font-semibold">
                    {getInitials(displayName)}
                  </AvatarFallback>
                </Avatar>
              </motion.div>

              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground truncate">
                        {displayName}
                      </h1>
                      <VerifiedBadge
                        verified={profile?.is_verified}
                        variant="badge"
                        label={getVerifiedBadgeLabel(profile?.role)}
                      />
                      <Badge variant="outline" className="rounded-full">
                        {displayRole}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground text-sm sm:text-base">{headline || displayRole}</p>
                    {formatLocation(profile || {}) && (
                      <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        {formatLocation(profile || {})}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-[12px]"
                      onClick={() => void handleShareProfile()}
                    >
                      <Share2 className="w-4 h-4" />
                      Share
                    </Button>
                    <Button variant="outline" size="sm" className="rounded-[12px]" asChild>
                      <Link href="/profile/settings">
                        <ShieldCheck className="w-4 h-4" />
                        Verify
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" className="rounded-[12px]" asChild>
                      <Link href="/profile/referrals">
                        <Users className="w-4 h-4" />
                        Refer
                      </Link>
                    </Button>
                    <Button size="sm" className="rounded-[12px]" asChild>
                      <Link href="/profile/complete">
                        <Edit className="w-4 h-4" />
                        Edit Profile
                      </Link>
                    </Button>
                  </div>
                </div>

                {/* Completeness */}
                <div className="rounded-[14px] border border-border bg-card/90 px-3.5 py-2.5 shadow-xs max-w-md">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-muted-foreground">Profile strength</span>
                    <span className="font-semibold tabular-nums">{profileCompleteness}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-primary"
                      initial={{ width: 0 }}
                      animate={{ width: `${profileCompleteness}%` }}
                      transition={{ duration: 0.6 }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 space-y-6">
        {/* Achievements */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {achievements.map((item) => (
            <div
              key={item.label}
              className={cn(
                'rounded-[20px] border p-4 shadow-card bg-card',
                'hover:shadow-md transition-shadow',
              )}
            >
              <div
                className={cn(
                  'w-9 h-9 rounded-[12px] border flex items-center justify-center mb-3',
                  item.tint,
                )}
              >
                <item.icon className="w-4 h-4" />
              </div>
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="text-lg font-semibold tracking-tight mt-0.5">{item.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Sidebar */}
          <div className="space-y-4">
            <motion.div
              className="rounded-[20px] border border-border bg-card p-5 shadow-card"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h3 className="font-semibold tracking-tight mb-3">About</h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4 whitespace-pre-wrap">
                {profile?.bio || storeUser?.bio || 'No bio yet. Add one to stand out.'}
              </p>
              <div className="space-y-2">
                {profile?.created_at && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="w-4 h-4 shrink-0" />
                    Joined{' '}
                    {new Intl.DateTimeFormat('en-US', {
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    }).format(new Date(profile.created_at))}
                  </div>
                )}
                {profile?.github_username && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Link2 className="w-4 h-4 shrink-0" />
                    <a
                      href={normalizeGitHub(profile.github_username)}
                      className="text-primary hover:underline truncate"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      github.com/{profile.github_username}
                    </a>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 mt-4 pt-4 border-t border-border">
                {social.github && (
                  <a href={social.github} target="_blank" rel="noopener noreferrer">
                    <Button variant="ghost" size="icon-sm">
                      <Github className="w-4 h-4" />
                    </Button>
                  </a>
                )}
                {social.linkedin && (
                  <a href={social.linkedin} target="_blank" rel="noopener noreferrer">
                    <Button variant="ghost" size="icon-sm">
                      <Linkedin className="w-4 h-4" />
                    </Button>
                  </a>
                )}
                {social.website && (
                  <a href={social.website} target="_blank" rel="noopener noreferrer">
                    <Button variant="ghost" size="icon-sm">
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                  </a>
                )}
              </div>
            </motion.div>

            <motion.div
              className="rounded-[20px] border border-border bg-card p-5 shadow-card"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
            >
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { label: 'Connections', value: profileStats.connections, href: '/connections' },
                  { label: 'Posts', value: profileStats.posts, href: '/feed' },
                  { label: 'Communities', value: profileStats.communities, href: '/network?tab=communities' },
                ].map((stat) => (
                  <Link key={stat.label} href={stat.href} className="group">
                    <p className="text-xl font-semibold tracking-tight tabular-nums group-hover:text-primary transition-colors">
                      {stat.value}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{stat.label}</p>
                  </Link>
                ))}
              </div>
            </motion.div>

            {/* Skills matrix */}
            <motion.div
              className="rounded-[20px] border border-border bg-card p-5 shadow-card"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <div className="flex items-center gap-2 mb-4">
                <Code className="w-4 h-4 text-primary" />
                <h3 className="font-semibold tracking-tight">Skills matrix</h3>
              </div>
              {skills.length === 0 ? (
                <p className="text-sm text-muted-foreground">No skills listed yet.</p>
              ) : (
                <div className="space-y-3">
                  {skills.slice(0, 8).map((skill, i) => {
                    const level = skillLevel(i, skills.length)
                    return (
                      <div key={skill}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-foreground">{skill}</span>
                          <span className="text-muted-foreground tabular-nums">{level}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <motion.div
                            className="h-full rounded-full bg-gradient-to-r from-primary to-violet-500"
                            initial={{ width: 0 }}
                            animate={{ width: `${level}%` }}
                            transition={{ duration: 0.5, delay: i * 0.04 }}
                          />
                        </div>
                      </div>
                    )
                  })}
                  {skills.length > 8 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {skills.slice(8).map((skill) => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>

            {/* AI coach */}
            <motion.div
              className="rounded-[20px] border border-violet-200 bg-violet-50/50 p-5 shadow-card"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-violet-700" />
                <h3 className="font-semibold tracking-tight text-violet-950">AI profile coach</h3>
              </div>
              <p className="text-xs text-violet-800/80 mb-3 leading-relaxed">
                Get improvement tips for bio, skills, and positioning.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="w-full rounded-[12px] border-violet-200 bg-white hover:bg-violet-50 mb-3"
                disabled={aiLoading}
                onClick={() => void handleAiImprove()}
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Improve my profile
                  </>
                )}
              </Button>
              <ul className="space-y-2">
                {aiTips.slice(0, 4).map((tip) => (
                  <li key={tip} className="text-xs text-violet-900/90 leading-relaxed flex gap-2">
                    <ArrowRight className="w-3 h-3 mt-0.5 shrink-0 text-violet-500" />
                    {tip}
                  </li>
                ))}
              </ul>
              {aiBioSuggestion && (
                <div className="mt-3 rounded-[12px] border border-violet-200 bg-white p-3">
                  <p className="text-[10px] uppercase tracking-wide text-violet-600 font-semibold mb-1">
                    Suggested bio
                  </p>
                  <p className="text-xs text-foreground leading-relaxed">{aiBioSuggestion}</p>
                </div>
              )}
            </motion.div>
          </div>

          {/* Main tabs */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="posts" className="w-full">
              <TabsList className="w-full grid grid-cols-2 sm:grid-cols-5 mb-5 h-auto p-1">
                <TabsTrigger value="posts" className="text-xs sm:text-sm">
                  Posts
                </TabsTrigger>
                <TabsTrigger value="experience" className="text-xs sm:text-sm">
                  Experience
                </TabsTrigger>
                <TabsTrigger value="projects" className="text-xs sm:text-sm">
                  Projects
                </TabsTrigger>
                <TabsTrigger value="organization" className="text-xs sm:text-sm">
                  {orgSectionTitle}
                </TabsTrigger>
                <TabsTrigger value="activity" className="text-xs sm:text-sm col-span-2 sm:col-span-1">
                  Activity
                </TabsTrigger>
              </TabsList>

              <TabsContent value="posts" className="space-y-3">
                {userPosts.length === 0 && (
                  <div className="rounded-[20px] border border-border bg-card p-8 text-center shadow-card">
                    <p className="text-sm text-muted-foreground mb-3">No posts yet.</p>
                    <Button size="sm" className="rounded-[12px]" asChild>
                      <Link href="/feed">Create a post</Link>
                    </Button>
                  </div>
                )}
                {userPosts.map((post, index) => (
                  <motion.div
                    key={post.id}
                    className="rounded-[20px] border border-border bg-card p-5 shadow-card hover:shadow-md transition-shadow"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(index * 0.04, 0.24) }}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar className="w-10 h-10 ring-2 ring-border">
                        <AvatarImage src={avatarSrc} />
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {getInitials(displayName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2 text-sm">
                          <span className="font-semibold tracking-tight">{displayName}</span>
                          <span className="text-muted-foreground">·</span>
                          <span className="text-muted-foreground text-xs">{post.time}</span>
                        </div>
                        <Link href={`/posts/${post.id}`} className="block group">
                          <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed group-hover:text-primary/90 transition-colors">
                            <LinkifiedText text={post.content} />
                          </p>
                        </Link>
                        {post.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-3">
                            {post.tags.map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-medium"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center gap-5 pt-3 mt-3 border-t border-border text-muted-foreground">
                          <span className="flex items-center gap-1.5 text-xs">
                            <Heart className="w-3.5 h-3.5" />
                            {post.likes}
                          </span>
                          <span className="flex items-center gap-1.5 text-xs">
                            <MessageCircle className="w-3.5 h-3.5" />
                            {post.comments}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </TabsContent>

              <TabsContent value="experience" className="space-y-0">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm text-muted-foreground">Interactive career timeline</p>
                  <Button variant="outline" size="sm" className="rounded-[12px]" asChild>
                    <Link href="/profile/complete">Edit Experience</Link>
                  </Button>
                </div>
                {experience.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6">No experience added yet.</p>
                ) : (
                  <div className="relative space-y-0 pl-2">
                    {experience.map((exp, index) => (
                      <motion.div
                        key={exp.id}
                        className="relative flex gap-4 pb-6"
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.06 }}
                      >
                        {index < experience.length - 1 && (
                          <span className="absolute left-[19px] top-12 bottom-0 w-px bg-border" />
                        )}
                        <div
                          className={cn(
                            'w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 z-[1] border',
                            exp.current
                              ? 'bg-primary/10 border-primary/20 text-primary'
                              : 'bg-muted border-border text-muted-foreground',
                          )}
                        >
                          <Briefcase className="w-4 h-4" />
                        </div>
                        <div className="flex-1 rounded-[16px] border border-border bg-card p-4 shadow-card">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h4 className="font-semibold tracking-tight text-sm">{exp.position}</h4>
                            {exp.current && (
                              <Badge variant="default" className="text-[10px] h-5">
                                Current
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mb-2">
                            {exp.company} · {formatExperiencePeriod(exp)}
                          </p>
                          {exp.description && (
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {exp.description}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="projects" className="space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <Layers className="w-4 h-4 text-primary" />
                  <p className="text-sm text-muted-foreground">
                    Projects & highlights
                    {!Array.isArray((profile?.role_details as ProfileRoleDetails | undefined)?.projects) &&
                      experience.length > 0 &&
                      ' (derived from experience)'}
                  </p>
                </div>
                {projects.length === 0 ? (
                  <div className="rounded-[20px] border border-border bg-card p-8 text-center shadow-card">
                    <p className="text-sm text-muted-foreground mb-3">No projects to show yet.</p>
                    <Button size="sm" className="rounded-[12px]" asChild>
                      <Link href="/profile/complete">Add experience</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {projects.map((project, index) => (
                      <motion.div
                        key={project.id}
                        className="rounded-[20px] border border-border bg-card p-4 shadow-card hover:shadow-md hover:border-primary/20 transition-all"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <h4 className="font-semibold tracking-tight text-sm">{project.title}</h4>
                        {project.description && (
                          <p className="text-xs text-muted-foreground mt-1.5 line-clamp-3 leading-relaxed">
                            {project.description}
                          </p>
                        )}
                        {project.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-3">
                            {project.tags.map((tag) => (
                              <span
                                key={tag}
                                className="text-[10px] px-2 py-0.5 rounded-full bg-muted border border-border"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        {project.url && (
                          <a
                            href={project.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-primary mt-3 hover:underline"
                          >
                            View <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </motion.div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="organization" className="space-y-3">
                {roleDetailRows.length === 0 && (
                  <p className="text-sm text-muted-foreground py-6">
                    No {orgSectionTitle.toLowerCase()} added yet.
                  </p>
                )}
                {roleDetailRows.map((row) => (
                  <div key={row.label} className="rounded-[16px] border border-border bg-card p-4 shadow-card">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 font-semibold">
                      {row.label}
                    </p>
                    <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                      <LinkifiedText text={row.value} />
                    </p>
                  </div>
                ))}
              </TabsContent>

              <TabsContent value="activity" className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {[
                    { label: 'Posts', value: profileStats.posts },
                    { label: 'Comments', value: profileStats.comments },
                    { label: 'Reactions', value: profileStats.reactions },
                    { label: 'Connections', value: profileStats.connections },
                    { label: 'Communities', value: profileStats.communities },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-[16px] border border-border bg-card p-4 text-center shadow-card"
                    >
                      <div className="text-xl font-semibold tracking-tight tabular-nums">
                        {item.value}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">{item.label}</div>
                    </div>
                  ))}
                </div>
                <div>
                  <h4 className="font-semibold tracking-tight mb-3">Recent posts</h4>
                  {userPosts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No posts yet.</p>
                  ) : (
                    userPosts.slice(0, 5).map((post) => (
                      <Link
                        key={post.id}
                        href={`/posts/${post.id}`}
                        className="block rounded-[16px] border border-border bg-card p-4 mb-2.5 shadow-card hover:border-primary/25 transition-colors"
                      >
                        <p className="text-sm text-foreground line-clamp-3 leading-relaxed">
                          <LinkifiedText text={post.content} />
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-2">
                          {post.time} · {post.likes} reactions · {post.comments} comments
                        </p>
                      </Link>
                    ))
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
