'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/lib/store'
import { useAuth } from '@/lib/providers/auth-provider'

export function useSuperAdminRoute(): { isReady: boolean } {
  const router = useRouter()
  const { isReady, authLoading, isAuthenticated } = useAuth()
  const platformRole = useAuthStore((s) => s.user?.platform_role)

  useEffect(() => {
    if (authLoading || !isReady) return
    if (!isAuthenticated) {
      router.replace('/login')
      return
    }
    if (platformRole !== 'SUPER_ADMIN') {
      router.replace('/dashboard')
    }
  }, [authLoading, isReady, isAuthenticated, platformRole, router])

  return { isReady }
}
