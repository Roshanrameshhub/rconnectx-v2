'use client'

import { use } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowLeft, Building2, ExternalLink, Globe2 } from 'lucide-react'
import { AppShell } from '@/components/layout/app-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { LinkifiedText } from '@/components/content/linkified-text'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { useStartup } from '@/lib/hooks/api/use-startups'

export default function EcosystemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  useProtectedRoute()
  const { id } = use(params)
  const { data: startup, isLoading } = useStartup(id)

  if (isLoading) {
    return (
      <AppShell>
        <CardSkeleton count={2} />
      </AppShell>
    )
  }

  if (!startup) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg py-16 text-center">
          <Building2 className="mx-auto mb-3 size-10 text-muted-foreground/40" />
          <h1 className="text-lg font-semibold text-foreground">Venture not found</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This ecosystem listing may have been removed.
          </p>
          <Button asChild variant="outline" className="mt-5 gap-1.5">
            <Link href="/ecosystem">
              <ArrowLeft className="size-4" /> Back to Ecosystem
            </Link>
          </Button>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-5 pb-12">
        <Link
          href="/ecosystem"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-4" /> Ecosystem
        </Link>

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-2xl border border-border/60 bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.08),_transparent_55%)]"
          />
          <div className="relative space-y-4">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Globe2 className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {startup.name}
              </h1>
              <div className="mt-3 flex flex-wrap gap-2">
                {startup.industry && <Badge variant="secondary">{startup.industry}</Badge>}
                {startup.stage && <Badge variant="outline">{startup.stage}</Badge>}
              </div>
            </div>
            {startup.website && (
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href={startup.website} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-3.5" />
                  Visit website
                </a>
              </Button>
            )}
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="rounded-2xl border border-border/60 bg-card p-6 shadow-[var(--shadow-xs)]"
        >
          <h2 className="text-base font-semibold text-foreground">About</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            <LinkifiedText
              text={startup.description || 'No additional details available.'}
            />
          </p>
        </motion.section>
      </div>
    </AppShell>
  )
}
