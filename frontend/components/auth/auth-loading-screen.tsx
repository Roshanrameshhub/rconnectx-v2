'use client'

import { Sparkles } from 'lucide-react'

export function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15">
        <Sparkles className="h-7 w-7 animate-pulse text-primary" />
      </div>
      <p className="text-sm text-muted-foreground">Loading your session...</p>
    </div>
  )
}
