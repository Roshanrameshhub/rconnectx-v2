'use client'

import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface BackButtonProps {
  className?: string
  label?: string
  fallbackHref?: string
}

export function navigateBack(router: ReturnType<typeof useRouter>, fallbackHref = '/dashboard'): void {
  if (typeof window === 'undefined') {
    router.push(fallbackHref)
    return
  }

  const referrer = document.referrer
  const sameOriginReferrer = Boolean(referrer && referrer.startsWith(window.location.origin))

  if (sameOriginReferrer && window.history.length > 1) {
    router.back()
    return
  }

  router.push(fallbackHref)
}

export function BackButton({
  className,
  label = 'Back',
  fallbackHref = '/dashboard',
}: BackButtonProps) {
  const router = useRouter()

  const handleBack = useCallback(() => {
    navigateBack(router, fallbackHref)
  }, [router, fallbackHref])

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleBack}
      aria-label={label}
      className={cn(
        'h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground',
        'transition-all duration-150 hover:-translate-x-0.5 active:translate-x-0 active:scale-95',
        'focus-visible:ring-2 focus-visible:ring-primary/40',
        className
      )}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
      <span className="hidden sm:inline text-xs font-medium">{label}</span>
    </Button>
  )
}
