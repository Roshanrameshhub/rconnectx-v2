'use client'

import { Suspense } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { AuthProvider } from '@/lib/providers/auth-provider'
import { QueryProvider } from '@/lib/providers/query-provider'
import { RouteTracker } from '@/components/navigation/route-tracker'
import { AuthBootstrapGate } from '@/components/auth/auth-bootstrap-gate'

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <AuthProvider>
        <AuthBootstrapGate>
          <Suspense fallback={null}>
            <RouteTracker />
          </Suspense>
          {children}
        </AuthBootstrapGate>
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </QueryProvider>
  )
}
