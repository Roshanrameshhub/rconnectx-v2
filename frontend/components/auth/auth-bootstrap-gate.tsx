'use client'

import { useAuth } from '@/lib/providers/auth-provider'
import { AuthLoadingScreen } from '@/components/auth/auth-loading-screen'

export function AuthBootstrapGate({ children }: { children: React.ReactNode }) {
  const { isReady } = useAuth()

  if (!isReady) {
    return <AuthLoadingScreen />
  }

  return <>{children}</>
}
