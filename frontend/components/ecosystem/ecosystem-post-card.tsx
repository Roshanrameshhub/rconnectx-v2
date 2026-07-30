'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  Bookmark,
  Building2,
  Calendar,
  ExternalLink,
  Heart,
  Mail,
  MessageCircle,
  MessageSquare,
  Share2,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CommentThread } from '@/components/social/comment-thread'
import { ConnectButton } from '@/components/social/connect-button'
import { LinkifiedText } from '@/components/content/linkified-text'
import { UserNameWithBadge } from '@/components/social/verified-badge'
import { ActionMenu } from '@/components/moderation/action-menu'
import { getPostLink } from '@/lib/content-links'
import { opportunityTypeLabel } from '@/lib/ecosystem'
import { formatTimeAgo, getInitials, roleLabel } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

export type EcosystemPost = {
  id: string
  content: string
  created_at: string
  post_type?: string
  liked?: boolean
  likes_count?: number
  comments_count?: number
  shares_count?: number
  image_url?: string
  media?: string[]
  author?: {
    id: string
    name?: string
    avatar?: string
    role?: string
    email?: string
    company?: string
    is_verified?: boolean
    role_details?: Record<string, unknown>
  }
  opportunity_details?: {
    title?: string
    organization?: string
    opportunity_type?: string
    application_link?: string
    location?: string
    work_mode?: string
  }
}

function formatRoleLabel(author: EcosystemPost['author']) {
  if (!author) return ''
  const role = author.role?.toLowerCase()
  const details = author.role_details || {}
  if (role === 'founder') {
    return `Founder · ${String(details.startup_name || author.company || 'Startup')}`
  }
  if (role === 'executive') {
    return `Executive · ${String(author.company || details.company_name || 'Company')}`
  }
  if (role === 'investor') {
    return `Investor · ${String(details.firm_name || author.company || 'Ventures')}`
  }
  if (role === 'developer') {
    return `Developer · ${String(details.primary_stack || author.company || 'Builder')}`
  }
  return roleLabel(author.role || '')
}

function badgeVariant(
  type?: string,
): 'default' | 'secondary' | 'success' | 'warning' | 'accent' | 'outline' {
  switch (type) {
    case 'funding':
      return 'success'
    case 'product_launch':
      return 'accent'
    case 'startup_update':
      return 'warning'
    case 'opportunity':
    case 'hiring':
      return 'secondary'
    default:
      return 'outline'
  }
}

function postTypeLabel(type?: string, authorRole?: string, oppType?: string) {
  if (type === 'opportunity') return opportunityTypeLabel(oppType)
  switch (type) {
    case 'funding':
      return 'Funding'
    case 'product_launch':
      return 'Product Launch'
    case 'startup_update':
      return 'Milestone'
    case 'hiring':
      return 'Hiring'
    default:
      if (authorRole?.toLowerCase() === 'developer') return 'Developer Showcase'
      if (authorRole?.toLowerCase() === 'executive') return 'Industry Insight'
      if (authorRole?.toLowerCase() === 'investor') return 'Investment Update'
      return 'Update'
  }
}

type EcosystemPostCardProps = {
  post: EcosystemPost
  index?: number
  currentUserId?: string
  isSaved: boolean
  commentsExpanded: boolean
  contactOpen: boolean
  startingChat: boolean
  onLike: (id: string) => void
  onSave: (id: string) => void
  onShare: (id: string) => void
  onToggleComments: (id: string) => void
  onToggleContact: (id: string) => void
  onMessage: (userId: string) => void
  onSchedule: (author: NonNullable<EcosystemPost['author']>) => void
  onEdit?: (post: { id: string; content: string; media?: string[] }) => void
  onDelete?: (id: string) => void
}

export function EcosystemPostCard({
  post,
  index = 0,
  currentUserId,
  isSaved,
  commentsExpanded,
  contactOpen,
  startingChat,
  onLike,
  onSave,
  onShare,
  onToggleComments,
  onToggleContact,
  onMessage,
  onSchedule,
  onEdit,
  onDelete,
}: EcosystemPostCardProps) {
  const author = post.author
  const authorId = author?.id
  const isOwner = authorId === currentUserId
  const opp = post.opportunity_details

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.04, 0.35) }}
      className="relative flex h-full flex-col rounded-2xl border border-border/60 bg-card p-5 shadow-[var(--shadow-xs)] transition-all hover:border-primary/30 hover:shadow-[var(--shadow-soft)]"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href={`/users/${authorId}`}>
            <Avatar className="size-10 shrink-0 border border-border/50">
              <AvatarImage src={author?.avatar || ''} />
              <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
                {getInitials(author?.name || 'U')}
              </AvatarFallback>
            </Avatar>
          </Link>
          <div className="min-w-0">
            <Link href={`/users/${authorId}`} className="block">
              <UserNameWithBadge
                name={author?.name || 'User'}
                verified={author?.is_verified}
                role={author?.role}
                badgeVariant="icon"
                nameClassName="truncate text-sm font-semibold text-foreground transition-colors hover:text-primary"
              />
            </Link>
            <p className="truncate text-[10px] text-muted-foreground">{formatRoleLabel(author)}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Badge variant={badgeVariant(post.post_type)} className="text-[10px]">
            {postTypeLabel(post.post_type, author?.role, opp?.opportunity_type)}
          </Badge>
          <ActionMenu
            isOwner={isOwner}
            reportType="ecosystem_post"
            contentId={post.id}
            copyLink={getPostLink(post.id)}
            onEdit={
              isOwner && onEdit
                ? () =>
                    onEdit({
                      id: post.id,
                      content: post.content,
                      media: post.media ?? (post.image_url ? [post.image_url] : []),
                    })
                : undefined
            }
            onDelete={isOwner && onDelete ? () => onDelete(post.id) : undefined}
          />
        </div>
      </div>

      {post.post_type === 'opportunity' && opp && (
        <div className="mb-3 space-y-1.5 rounded-xl border border-sky-200/60 bg-sky-50/50 p-3">
          <h4 className="line-clamp-2 text-sm font-semibold text-foreground">{opp.title}</h4>
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Building2 className="size-3 shrink-0" />
            <span className="truncate">{opp.organization}</span>
          </p>
          {(opp.location || opp.work_mode) && (
            <p className="text-[11px] text-muted-foreground">
              {[opp.location, opp.work_mode].filter(Boolean).join(' · ')}
            </p>
          )}
          {opp.application_link && (
            <a
              href={opp.application_link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              View details <ExternalLink className="size-3" />
            </a>
          )}
        </div>
      )}

      <p className="flex-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 line-clamp-4">
        <LinkifiedText text={post.content} />
      </p>

      <p className="mt-2 text-[10px] text-muted-foreground">{formatTimeAgo(post.created_at)}</p>

      <div className="mt-3 flex items-center justify-between border-t border-border/40 pt-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => onLike(post.id)}
            className={cn(
              'flex items-center gap-1 font-medium transition-colors',
              post.liked ? 'text-rose-500' : 'hover:text-rose-500',
            )}
          >
            <Heart className={cn('size-4', post.liked && 'fill-rose-500 text-rose-500')} />
            {post.likes_count ?? 0}
          </button>
          <button
            type="button"
            onClick={() => onToggleComments(post.id)}
            className="flex items-center gap-1 font-medium transition-colors hover:text-primary"
          >
            <MessageCircle className="size-4" />
            {post.comments_count ?? 0}
          </button>
          <button
            type="button"
            onClick={() => onSave(post.id)}
            className={cn(
              'transition-colors',
              isSaved ? 'text-primary' : 'hover:text-primary',
            )}
          >
            <Bookmark className={cn('size-4', isSaved && 'fill-primary text-primary')} />
          </button>
          <button type="button" onClick={() => onShare(post.id)} className="hover:text-foreground">
            <Share2 className="size-4" />
          </button>
        </div>

        {!isOwner && authorId && (
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              className="h-7 border-primary/20 bg-primary/[0.04] px-2 text-[10px] text-primary hover:border-primary/40"
              onClick={() => onToggleContact(post.id)}
            >
              Connect
            </Button>
            {contactOpen && (
              <div className="absolute bottom-9 right-0 z-50 w-44 space-y-1 rounded-xl border border-border bg-popover p-1.5 shadow-xl">
                <button
                  type="button"
                  disabled={startingChat}
                  onClick={() => onMessage(authorId)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-foreground hover:bg-secondary disabled:opacity-50"
                >
                  <MessageSquare className="size-4 text-muted-foreground" /> Message
                </button>
                {author?.email && (
                  <a
                    href={`mailto:${author.email}?subject=RConnectX%20Ecosystem%20Connect`}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-foreground hover:bg-secondary"
                  >
                    <Mail className="size-4 text-muted-foreground" /> Email
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => author && onSchedule(author)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-foreground hover:bg-secondary"
                >
                  <Calendar className="size-4 text-muted-foreground" /> Schedule
                </button>
                <div className="px-2 py-1">
                  <ConnectButton userId={authorId} size="sm" />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {commentsExpanded && (
        <div className="mt-3 border-t border-border/30 pt-3">
          <CommentThread postId={post.id} />
        </div>
      )}
    </motion.article>
  )
}
