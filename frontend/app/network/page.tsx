'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ConnectButton } from '@/components/social/connect-button'
import { NetworkFilterSheet } from '@/components/network/network-filter-sheet'
import { usersAPI, messagesAPI } from '@/services/api'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import {
  useCommunities,
  useJoinCommunity,
  useLeaveCommunity,
} from '@/lib/hooks/api/use-communities'
import { getInitials, roleLabel } from '@/lib/utils/format'
import { formatLocation } from '@/lib/utils/location'
import { normalizeLinkedIn, normalizeGitHub, normalizeWebsite } from '@/lib/utils/links'
import {
  EMPTY_NETWORK_FILTERS,
  countActiveFilters,
  filterNetworkMembers,
  type NetworkFilters,
} from '@/lib/network/filters'
import {
  Users,
  Search,
  Mail,
  Linkedin,
  Github,
  ExternalLink,
  MessageSquare,
  Calendar,
  Filter,
  Users2,
  MapPin,
  Building2,
  Plus,
  UserPlus,
  Sparkles,
} from 'lucide-react'
import { UserNameWithBadge } from '@/components/social/verified-badge'
import type { ApiUserRecommendation } from '@/lib/types/api'
import { openGmailCompose } from './email-actions'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 12

function orgSummary(user: ApiUserRecommendation): string {
  const rd = user.role_details || {}
  const role = user.role?.toLowerCase()
  if (role === 'student') return user.college || String(rd.college_name || '—')
  if (role === 'founder') return String(rd.startup_name || user.company || '—')
  if (role === 'investor' || role === 'mentor') return String(rd.organization || user.company || '—')
  return user.company || String(rd.company_name || '—')
}

export default function NetworkPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <CardSkeleton count={PAGE_SIZE} />
        </AppShell>
      }
    >
      <NetworkPageContent />
    </Suspense>
  )
}

function NetworkPageContent() {
  useProtectedRoute()
  const router = useRouter()
  const searchParams = useSearchParams()

  const [activeTab, setActiveTab] = useState<'people' | 'communities'>('people')
  const [members, setMembers] = useState<ApiUserRecommendation[]>([])
  const [loadingMembers, setLoadingMembers] = useState(true)
  const communitiesQuery = useCommunities()
  const joinMutation = useJoinCommunity()
  const leaveMutation = useLeaveCommunity()
  const communities = communitiesQuery.data ?? []
  const loadingCommunities = communitiesQuery.isLoading
  const [filters, setFilters] = useState<NetworkFilters>(EMPTY_NETWORK_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [communitySearch, setCommunitySearch] = useState('')
  const [visibleCommunities, setVisibleCommunities] = useState(PAGE_SIZE)

  useEffect(() => {
    const country = searchParams.get('country')
    const tab = searchParams.get('tab')
    if (tab === 'communities' || tab === 'people') setActiveTab(tab)
    setFilters((prev) => ({
      ...prev,
      country: country?.trim() || '',
    }))
  }, [searchParams])

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true)
    try {
      const { data } = await usersAPI.getDirectory()
      setMembers(data.users || [])
    } catch {
      setMembers([])
      toast.error('Failed to load network members')
    } finally {
      setLoadingMembers(false)
    }
  }, [])

  useEffect(() => {
    loadMembers()
  }, [loadMembers])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [filters])

  const filteredMembers = useMemo(
    () => filterNetworkMembers(members, filters),
    [members, filters],
  )

  const visibleMembers = filteredMembers.slice(0, visibleCount)
  const hasMoreMembers = visibleCount < filteredMembers.length

  const filteredCommunities = useMemo(() => {
    if (!communitySearch.trim()) return communities
    const q = communitySearch.toLowerCase()
    return communities.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q),
    )
  }, [communities, communitySearch])

  const visibleCommunityList = filteredCommunities.slice(0, visibleCommunities)
  const hasMoreCommunities = visibleCommunities < filteredCommunities.length

  const activeFilterCount = countActiveFilters(filters)

  const handleStartChat = async (userId: string) => {
    try {
      const { data } = await messagesAPI.createConversation([userId])
      const convId = data.conversation?.id
      router.push(convId ? `/messages?conversation=${convId}` : '/messages')
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Could not start conversation')
    }
  }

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
    } catch {
      toast.error('Failed to update community')
    }
  }

  const joinPending = joinMutation.isPending || leaveMutation.isPending

  const resetFilters = () => {
    setFilters(EMPTY_NETWORK_FILTERS)
    if (searchParams.get('country')) {
      router.push('/network')
    }
    toast.success('Filters reset')
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6 pb-12">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[24px] border border-border bg-card shadow-card"
        >
          <div className="absolute inset-0 mesh-gradient opacity-80 pointer-events-none" />
          <div className="relative p-5 sm:p-7 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <Badge variant="secondary" className="rounded-full">
                  Network
                </Badge>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                  People &amp; communities
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Discover founders, mentors, and builders. Connect, message, schedule, or join
                  communities that match your path.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="rounded-[12px]" asChild>
                  <Link href="/network/requests">
                    <UserPlus className="w-4 h-4" />
                    Requests
                  </Link>
                </Button>
                {activeTab === 'communities' && (
                  <Button className="rounded-[12px]" onClick={() => router.push('/communities/new')}>
                    <Plus className="w-4 h-4" />
                    Create community
                  </Button>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-1 p-1 rounded-[16px] border border-border bg-card/90 shadow-xs w-full sm:w-fit">
                {(
                  [
                    { id: 'people' as const, label: 'People', icon: Users },
                    { id: 'communities' as const, label: 'Communities', icon: Users2 },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'flex items-center gap-2 px-4 py-2.5 rounded-[12px] text-sm font-semibold transition-all flex-1 sm:flex-none justify-center',
                      activeTab === tab.id
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                    )}
                  >
                    <tab.icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'people' && (
                <div className="flex flex-1 gap-2">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name..."
                      value={filters.name}
                      onChange={(e) => setFilters((prev) => ({ ...prev, name: e.target.value }))}
                      className="pl-9 h-10 rounded-[14px]"
                    />
                  </div>
                  <Button
                    variant="outline"
                    className="h-10 gap-2 rounded-[14px] shrink-0"
                    onClick={() => setFiltersOpen(true)}
                  >
                    <Filter className="w-4 h-4" />
                    Filters
                    {activeFilterCount > 0 && (
                      <span className="rounded-full bg-primary text-primary-foreground text-[10px] font-bold px-1.5 py-0.5 min-w-[1.25rem]">
                        {activeFilterCount}
                      </span>
                    )}
                  </Button>
                </div>
              )}

              {activeTab === 'communities' && (
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search communities..."
                    value={communitySearch}
                    onChange={(e) => {
                      setCommunitySearch(e.target.value)
                      setVisibleCommunities(PAGE_SIZE)
                    }}
                    className="pl-9 h-10 rounded-[14px]"
                  />
                </div>
              )}
            </div>
          </div>
        </motion.section>

        <AnimatePresence mode="wait">
          {/* People */}
          {activeTab === 'people' && (
            <motion.div
              key="people"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28 }}
              className="space-y-4"
            >
              {filters.country && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-primary/15 bg-primary/5 px-4 py-3">
                  <p className="text-sm text-foreground">
                    Showing members in <span className="font-semibold">{filters.country}</span>
                  </p>
                  <Button variant="outline" size="sm" className="rounded-[12px]" asChild>
                    <Link href="/network">All countries</Link>
                  </Button>
                </div>
              )}

              {loadingMembers ? (
                <CardSkeleton count={PAGE_SIZE} />
              ) : filteredMembers.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No matches"
                  description="Try adjusting your search or filters."
                />
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                      <span className="font-semibold text-foreground tabular-nums">
                        {filteredMembers.length}
                      </span>{' '}
                      member{filteredMembers.length === 1 ? '' : 's'}
                    </p>
                    {activeFilterCount > 0 && (
                      <Button variant="ghost" size="sm" onClick={resetFilters}>
                        Clear filters
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {visibleMembers.map((member, index) => {
                      const location = formatLocation(member)
                      const openProfile = () => router.push(`/users/${member.id}`)
                      return (
                        <motion.div
                          key={member.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(index * 0.03, 0.24) }}
                          role="button"
                          tabIndex={0}
                          onClick={openProfile}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              openProfile()
                            }
                          }}
                          className="rounded-[20px] border border-border bg-card p-4 flex flex-col gap-3 shadow-card hover:shadow-md hover:border-primary/25 transition-all cursor-pointer"
                        >
                          <div className="flex items-start gap-3">
                            <Avatar className="w-12 h-12 ring-2 ring-border shrink-0">
                              <AvatarImage src={member.avatar || ''} />
                              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                                {getInitials(member.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <UserNameWithBadge
                                name={member.name}
                                verified={member.is_verified}
                                role={member.role}
                                layout="stacked"
                                nameClassName="font-semibold text-sm tracking-tight text-foreground truncate"
                              />
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <Badge variant="outline" className="text-[10px] px-2 py-0 h-5 font-medium">
                                  {roleLabel(member.role)}
                                </Badge>
                                {member.is_verified && (
                                  <Badge variant="success" className="text-[10px] px-2 py-0 h-5">
                                    Verified
                                  </Badge>
                                )}
                              </div>
                              {member.match_factors?.[0] && (
                                <p className="text-[11px] text-primary mt-1.5 truncate flex items-center gap-1">
                                  <Sparkles className="w-3 h-3 shrink-0" />
                                  {member.match_factors[0]}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1.5 text-xs text-muted-foreground">
                            <p className="flex items-center gap-1.5 truncate">
                              <Building2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                              <span className="truncate">{orgSummary(member)}</span>
                            </p>
                            {location && (
                              <p className="flex items-center gap-1.5 truncate">
                                <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                                {location}
                              </p>
                            )}
                            {member.skills && member.skills.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-1">
                                {member.skills.slice(0, 3).map((skill) => (
                                  <span
                                    key={skill}
                                    className="text-[10px] bg-muted px-2 py-0.5 rounded-full border border-border"
                                  >
                                    {skill}
                                  </span>
                                ))}
                                {member.skills.length > 3 && (
                                  <span className="text-[10px] text-muted-foreground">
                                    +{member.skills.length - 3}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div
                            className="flex items-center gap-2.5 text-muted-foreground border-t border-border pt-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              title={member.email ? 'Email' : 'Email unavailable'}
                              disabled={!member.email}
                              onClick={() => member.email && openGmailCompose(member.email)}
                              className={
                                member.email
                                  ? 'hover:text-primary transition-colors'
                                  : 'opacity-40 cursor-not-allowed'
                              }
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            {member.role_details?.linkedin && (
                              <a
                                href={normalizeLinkedIn(member.role_details.linkedin)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-primary transition-colors"
                                title="LinkedIn"
                              >
                                <Linkedin className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {(member.role_details?.github || member.github_username) && (
                              <a
                                href={normalizeGitHub(
                                  member.role_details?.github || member.github_username,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-primary transition-colors"
                                title="GitHub"
                              >
                                <Github className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {member.role_details?.website && (
                              <a
                                href={normalizeWebsite(member.role_details.website)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-primary transition-colors"
                                title="Website"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>

                          <div
                            className="grid grid-cols-2 gap-2 mt-auto"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ConnectButton userId={member.id} size="sm" />
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void handleStartChat(member.id)}
                              className="h-8 text-xs rounded-[10px]"
                            >
                              <MessageSquare className="w-3.5 h-3.5 mr-1" />
                              Message
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                router.push(`/sessions?action=schedule&targetId=${member.id}`)
                              }
                              className="h-8 text-xs col-span-2 rounded-[10px]"
                            >
                              <Calendar className="w-3.5 h-3.5 mr-1" />
                              Schedule
                            </Button>
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>

                  {hasMoreMembers && (
                    <div className="flex justify-center pt-2">
                      <Button
                        variant="outline"
                        className="rounded-[14px]"
                        onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                      >
                        Load more
                      </Button>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}

          {/* Communities */}
          {activeTab === 'communities' && (
            <motion.div
              key="communities"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28 }}
              className="space-y-4"
            >
              {loadingCommunities ? (
                <CardSkeleton count={6} />
              ) : filteredCommunities.length === 0 ? (
                <EmptyState
                  icon={Users2}
                  title="No communities"
                  description="Try a different search or create one."
                  action={
                    <Button className="rounded-[12px]" onClick={() => router.push('/communities/new')}>
                      <Plus className="w-4 h-4" />
                      Create community
                    </Button>
                  }
                />
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground tabular-nums">
                      {filteredCommunities.length}
                    </span>{' '}
                    communit{filteredCommunities.length === 1 ? 'y' : 'ies'}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {visibleCommunityList.map((community, index) => {
                      const isMember = Boolean(community.is_member)
                      const discussionCount = community.activity?.total_discussions ?? 0
                      return (
                        <motion.div
                          key={community.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(index * 0.03, 0.24) }}
                          className="rounded-[20px] border border-border bg-card p-4 flex flex-col gap-3 shadow-card hover:shadow-md hover:border-primary/25 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-[12px] bg-violet-50 border border-violet-100 flex items-center justify-center font-bold text-violet-700 shrink-0">
                              {community.name[0]?.toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="font-semibold text-sm tracking-tight truncate">
                                {community.name}
                              </h3>
                              <p className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3 h-3" />
                                  {community.member_count}
                                </span>
                                {discussionCount > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <MessageSquare className="w-3 h-3" />
                                    {discussionCount}
                                  </span>
                                )}
                              </p>
                            </div>
                            {isMember && (
                              <Badge variant="success" className="text-[10px] shrink-0">
                                Joined
                              </Badge>
                            )}
                          </div>

                          {community.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                              {community.description}
                            </p>
                          )}

                          {community.tags && community.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {community.tags.slice(0, 3).map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] bg-muted px-2 py-0.5 rounded-full border border-border text-muted-foreground"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-2 mt-auto pt-2 border-t border-border">
                            <Button
                              variant={isMember ? 'outline' : 'default'}
                              size="sm"
                              disabled={joinPending}
                              onClick={() => void handleJoinToggle(community.id)}
                              className="text-xs h-8 rounded-[10px]"
                            >
                              {joinPending ? 'Updating...' : isMember ? 'Leave' : 'Join'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              asChild
                              className="text-xs h-8 rounded-[10px] border border-border"
                            >
                              <Link href={`/communities/${community.id}`}>View</Link>
                            </Button>
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>

                  {hasMoreCommunities && (
                    <div className="flex justify-center pt-2">
                      <Button
                        variant="outline"
                        className="rounded-[14px]"
                        onClick={() => setVisibleCommunities((n) => n + PAGE_SIZE)}
                      >
                        Load more
                      </Button>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <NetworkFilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        onChange={setFilters}
        onReset={resetFilters}
      />
    </AppShell>
  )
}
