'use client'

import { useAuth } from '@/lib/providers/auth-provider'

/** True once auth bootstrap has finished (persist restored + session validated). */
export function useAuthHydrated(): boolean {
  return useAuth().isReady
}
