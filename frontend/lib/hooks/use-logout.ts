'use client'

import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { authAPI } from '@/services/api'
import { useAuth } from '@/lib/providers/auth-provider'

export function useLogout(): () => void {
  const router = useRouter()
  const { logout } = useAuth()

  return useCallback(() => {
    logout()
    router.replace('/login')
    void authAPI.logout().catch(() => {
      // Best-effort server logout
    })
  }, [logout, router])
}
