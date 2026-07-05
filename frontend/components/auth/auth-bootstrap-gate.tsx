'use client'

import { useAuth } from '@/lib/providers/auth-provider'
import { AuthLoadingScreen } from '@/components/auth/auth-loading-screen'

export function AuthBootstrapGate({ children }: { children: React.ReactNode }) {
  const { authLoading } = useAuth()

  if (authLoading) {
    return <AuthLoadingScreen />
  }

  return <>{children}</>
}
