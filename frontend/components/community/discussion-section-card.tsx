'use client'

import type { LucideIcon } from 'lucide-react'
import { COMMUNITY_CARD, COMMUNITY_SECTION_TITLE } from '@/lib/community/layout'
import { EmptyState } from '@/components/ui/empty-state'
import { MessageSquare } from 'lucide-react'

interface DiscussionSectionCardProps {
  title: string
  icon?: LucideIcon
  children: React.ReactNode
  empty?: boolean
  emptyAction?: React.ReactNode
}

export function DiscussionSectionCard({
  title,
  icon: Icon,
  children,
  empty = false,
  emptyAction,
}: DiscussionSectionCardProps) {
  return (
    <section className={`${COMMUNITY_CARD} space-y-4`}>
      <h2 className={`${COMMUNITY_SECTION_TITLE} pointer-events-none flex select-none items-center gap-2`}>
        {Icon && <Icon className="h-5 w-5 text-primary" />}
        {title}
      </h2>
      {empty ? (
        <EmptyState
          icon={MessageSquare}
          title="No discussions yet"
          description="Be the first to start a discussion."
          action={emptyAction}
        />
      ) : (
        <div className="space-y-4">{children}</div>
      )}
    </section>
  )
}
