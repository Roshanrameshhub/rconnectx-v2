'use client'

import { useEffect, useState } from 'react'
import { useAuthStore } from '@/lib/store'

/** True once zustand persist has restored auth from localStorage. */
export function useAuthHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) {
      setHydrated(true)
      return
    }
    return useAuthStore.persist.onFinishHydration(() => setHydrated(true))
  }, [])

  return hydrated
}
