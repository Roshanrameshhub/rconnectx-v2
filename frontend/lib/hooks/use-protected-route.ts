'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { isPublicPath } from '@/lib/auth/routes'
import { saveLastRoute } from '@/lib/auth/session'
import { useAuth } from '@/lib/providers/auth-provider'

export function useProtectedRoute(): {
  isReady: boolean
  isAuthenticated: boolean
  isLoading: boolean
} {
  const router = useRouter()
  const pathname = usePathname()
  const { isReady, authLoading, isAuthenticated } = useAuth()

  useEffect(() => {
    if (authLoading || !isReady) return
    if (isAuthenticated) return
    if (isPublicPath(pathname)) return

    const search = typeof window !== 'undefined' ? window.location.search : ''
    const fullPath = search ? `${pathname}${search}` : pathname
    saveLastRoute(fullPath)
    router.replace('/login')
  }, [authLoading, isReady, isAuthenticated, pathname, router])

  return {
    isReady,
    isAuthenticated: isAuthenticated && isReady,
    isLoading: authLoading || !isReady,
  }
}
