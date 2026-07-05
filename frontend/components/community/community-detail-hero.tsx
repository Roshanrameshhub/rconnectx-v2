'use client'

import { Calendar, MessageSquare, Share2, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { COMMUNITY_HERO_GRADIENT, COMMUNITY_PAGE_TITLE, COMMUNITY_META } from '@/lib/community/layout'
import type { ApiCommunity } from '@/lib/types/api'
import { formatTimeAgo } from '@/lib/utils/format'

interface CommunityDetailHeroProps {
  community: ApiCommunity
  isMember: boolean
  onJoin: () => void
  onLeave: () => void
  onCreateDiscussion: () => void
  joinPending?: boolean
  leavePending?: boolean
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border/40 bg-background/60 p-4 text-center backdrop-blur-sm">
      <p className="text-2xl font-bold text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

export function CommunityDetailHero({
  community,
  isMember,
  onJoin,
  onLeave,
  onCreateDiscussion,
  joinPending = false,
  leavePending = false,
}: CommunityDetailHeroProps) {
  const activity = community.activity

  const handleShare = async () => {
    try {
      const url = `${window.location.origin}/communities/${community.id}`
      await navigator.clipboard.writeText(url)
      toast.success('Community link copied')
    } catch {
      toast.error('Could not copy link')
    }
  }

  const handleInvite = async () => {
    try {
      const url = `${window.location.origin}/communities/${community.id}`
      if (navigator.share) {
        await navigator.share({ title: community.name, url })
      } else {
        await navigator.clipboard.writeText(url)
        toast.success('Invite link copied')
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        toast.error('Could not share invite')
      }
    }
  }

  const primaryTag = community.tags?.[0]

  return (
    <section className={COMMUNITY_HERO_GRADIENT}>
      <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
      <div className="relative grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <div className="flex items-start gap-4">
            <Avatar className="h-16 w-16 border-2 border-primary/20">
              <AvatarFallback className="bg-primary/15 text-2xl font-bold text-primary">
                {community.name[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className={COMMUNITY_PAGE_TITLE}>{community.name}</h1>
              {primaryTag && (
                <span className="mt-2 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  {primaryTag}
                </span>
              )}
            </div>
          </div>

          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            {community.description || 'Welcome to this community.'}
          </p>

          <div className={`flex flex-wrap items-center gap-4 ${COMMUNITY_META}`}>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4" />
              {community.member_count} members
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              Created {formatTimeAgo(community.created_at)}
            </span>
          </div>

          {community.tags && community.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {community.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-border/50 bg-background/50 px-3 py-1 text-xs text-muted-foreground"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Members" value={community.member_count} />
          <StatCard label="Discussions" value={activity?.total_discussions ?? 0} />
          <StatCard label="Posts" value={activity?.total_comments ?? 0} />
          <StatCard label="Active this week" value={activity?.discussions_this_week ?? 0} />
        </div>
      </div>

      <div className="relative mt-6 flex flex-wrap gap-2 border-t border-border/40 pt-6">
        {!isMember ? (
          <Button onClick={onJoin} disabled={joinPending} className="glow-primary">
            <UserPlus className="mr-2 h-4 w-4" />
            Join Community
          </Button>
        ) : (
          <>
            <span className="inline-flex items-center rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
              Joined
            </span>
            <Button variant="outline" onClick={onLeave} disabled={leavePending}>
              Leave
            </Button>
            <Button onClick={onCreateDiscussion} className="glow-primary">
              <MessageSquare className="mr-2 h-4 w-4" />
              Create Discussion
            </Button>
          </>
        )}
        <Button variant="outline" onClick={handleInvite}>
          <UserPlus className="mr-2 h-4 w-4" />
          Invite
        </Button>
        <Button variant="outline" onClick={handleShare}>
          <Share2 className="mr-2 h-4 w-4" />
          Share
        </Button>
      </div>

      {!isMember && (
        <p className="relative mt-4 rounded-xl border border-border/50 bg-background/40 p-4 text-sm text-muted-foreground">
          Join this community to participate in discussions and access community content.
        </p>
      )}
    </section>
  )
}
