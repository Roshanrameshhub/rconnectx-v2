'use client'

import { AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { COMMUNITY_CARD } from '@/lib/community/layout'

interface CommunityErrorCardProps {
  title?: string
  message?: string
  onRetry?: () => void
}

export function CommunityErrorCard({
  title = 'Something went wrong',
  message = 'We could not load this content right now. Please try again.',
  onRetry,
}: CommunityErrorCardProps) {
  return (
    <div className={`${COMMUNITY_CARD} flex flex-col items-center text-center`}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10">
        <AlertCircle className="h-7 w-7 text-destructive" />
      </div>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Try again
        </Button>
      )}
    </div>
  )
}
