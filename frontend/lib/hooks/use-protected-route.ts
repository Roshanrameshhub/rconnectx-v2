'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/lib/store'
import { useAuthHydrated } from '@/lib/hooks/use-auth-hydrated'

export function useProtectedRoute(): void {
  const router = useRouter()
  const token = useAuthStore((s) => s.token)
  const hydrated = useAuthHydrated()

  useEffect(() => {
    if (hydrated && !token) {
      router.replace('/login')
    }
  }, [hydrated, token, router])
}
