'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { BackButton } from '@/components/navigation/back-button'
import { CommunityBreadcrumbs, type CommunityBreadcrumbItem } from '@/components/community/community-breadcrumbs'
import { Button } from '@/components/ui/button'
import { COMMUNITY_PAGE_TITLE } from '@/lib/community/layout'

interface CommunityPageHeaderProps {
  title: string
  breadcrumbs: CommunityBreadcrumbItem[]
  backFallbackHref?: string
  backLabel?: string
  showCommunityBackLink?: boolean
  actions?: React.ReactNode
}

export function CommunityPageHeader({
  title,
  breadcrumbs,
  backFallbackHref = '/community',
  backLabel = 'Back',
  showCommunityBackLink = false,
  actions,
}: CommunityPageHeaderProps) {
  return (
    <header className="space-y-4 border-b border-border/50 bg-background/80 pb-6 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <BackButton fallbackHref={backFallbackHref} label={backLabel} />
            {showCommunityBackLink && (
              <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
                <Link href="/community">
                  <ArrowLeft className="mr-1.5 h-4 w-4" />
                  Back to Community
                </Link>
              </Button>
            )}
          </div>
          <CommunityBreadcrumbs items={breadcrumbs} />
          <h1 className={COMMUNITY_PAGE_TITLE}>{title}</h1>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}
