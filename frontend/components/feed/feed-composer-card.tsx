'use client'

import { Image as ImageIcon, ListChecks, PenLine, Sparkles } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { getInitials } from '@/lib/utils/format'
import { getMediaUrl } from '@/lib/config/api'

type FeedComposerCardProps = {
  userName?: string
  userAvatar?: string | null
  onCompose: () => void
  onComposeImage?: () => void
  onComposePoll?: () => void
}

export function FeedComposerCard({
  userName,
  userAvatar,
  onCompose,
  onComposeImage,
  onComposePoll,
}: FeedComposerCardProps) {
  return (
    <div className="rounded-[20px] border border-border bg-card p-4 shadow-card">
      <div className="flex items-start gap-3">
        <Avatar className="w-11 h-11 ring-2 ring-border shrink-0">
          <AvatarImage src={getMediaUrl(userAvatar)} />
          <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
            {getInitials(userName || 'U')}
          </AvatarFallback>
        </Avatar>
        <button
          type="button"
          onClick={onCompose}
          className="flex-1 text-left rounded-[14px] border border-border bg-muted/40 hover:bg-muted px-4 py-3 text-sm text-muted-foreground transition-colors"
        >
          What&apos;s on your mind, {userName?.split(' ')[0] || 'founder'}?
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button type="button" variant="ghost" size="sm" className="h-9 gap-2 text-muted-foreground" onClick={onCompose}>
          <PenLine className="w-4 h-4 text-primary" />
          Write
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 gap-2 text-muted-foreground"
          onClick={onComposeImage || onCompose}
        >
          <ImageIcon className="w-4 h-4 text-sky-600" />
          Media
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 gap-2 text-muted-foreground"
          onClick={onComposePoll || onCompose}
        >
          <ListChecks className="w-4 h-4 text-violet-600" />
          Poll
        </Button>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Sparkles className="w-3.5 h-3.5 text-violet-500" />
          AI assist in composer
        </span>
      </div>
    </div>
  )
}
