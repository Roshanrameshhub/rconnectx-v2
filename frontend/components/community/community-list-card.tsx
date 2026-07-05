'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { MessageSquare, Users } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { COMMUNITY_CARD_INTERACTIVE, COMMUNITY_CARD_TITLE, COMMUNITY_META } from '@/lib/community/layout'
import type { ApiCommunity } from '@/lib/types/api'
import { formatTimeAgo } from '@/lib/utils/format'

interface CommunityListCardProps {
  community: ApiCommunity
  index?: number
  onJoinToggle?: (id: string) => void
  joinPending?: boolean
}

export function CommunityListCard({
  community,
  index = 0,
  onJoinToggle,
  joinPending = false,
}: CommunityListCardProps) {
  const discussionCount = community.activity?.total_discussions ?? 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className={`${COMMUNITY_CARD_INTERACTIVE} flex h-full flex-col`}
    >
      <div className="flex items-start gap-4">
        <Avatar className="h-12 w-12 shrink-0 border border-border/50">
          <AvatarFallback className="bg-primary/15 text-lg font-semibold text-primary">
            {community.name[0]?.toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h3 className={`${COMMUNITY_CARD_TITLE} truncate`}>{community.name}</h3>
          <p className={`${COMMUNITY_META} mt-1 line-clamp-2`}>
            {community.description || 'No description yet.'}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-4 w-4" />
          {community.member_count} members
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="h-4 w-4" />
          {discussionCount} discussions
        </span>
      </div>

      {community.created_at && (
        <p className={`${COMMUNITY_META} mt-2`}>
          Latest activity · {formatTimeAgo(community.created_at)}
        </p>
      )}

      {community.tags && community.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {community.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-secondary/80 px-2.5 py-0.5 text-xs text-muted-foreground"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto flex gap-2 pt-5">
        {onJoinToggle && !community.is_member && (
          <Button
            size="sm"
            className="glow-primary flex-1"
            disabled={joinPending}
            onClick={(e) => {
              e.preventDefault()
              onJoinToggle(community.id)
            }}
          >
            {joinPending ? 'Joining...' : 'Join'}
          </Button>
        )}
        {onJoinToggle && community.is_member && (
          <Button
            size="sm"
            variant="outline"
            className="flex-1"
            disabled={joinPending}
            onClick={(e) => {
              e.preventDefault()
              onJoinToggle(community.id)
            }}
          >
            {joinPending ? 'Updating...' : 'Leave'}
          </Button>
        )}
        <Button size="sm" variant="outline" className="flex-1" asChild>
          <Link href={`/communities/${community.id}`}>View</Link>
        </Button>
      </div>
    </motion.div>
  )
}
