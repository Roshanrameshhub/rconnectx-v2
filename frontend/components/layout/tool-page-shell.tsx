'use client'

import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import { BackButton } from '@/components/navigation/back-button'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { cn } from '@/lib/utils'

interface ToolPageShellProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}

/** Lightweight shell for utility pages (School, Dictionary, etc.) with global back navigation. */
export function ToolPageShell({ title, description, children, className }: ToolPageShellProps) {
  useProtectedRoute()

  return (
    <div className={cn('min-h-screen bg-background', className)}>
      <header className="sticky top-0 z-30 px-4 pt-3 pb-2">
        <div className="mx-auto flex max-w-7xl items-center gap-3 rounded-[20px] border border-border bg-card/90 px-4 py-3 shadow-nav backdrop-blur-xl sm:px-5">
          <BackButton />
          <Link href="/dashboard" className="flex items-center gap-2 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-[12px] bg-primary shadow-sm">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground">{title}</h1>
            {description && (
              <p className="truncate text-xs text-muted-foreground mt-0.5">{description}</p>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6 pb-24">{children}</main>
    </div>
  )
}
