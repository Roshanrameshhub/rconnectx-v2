/** Client-side session helpers: last route, scroll restoration. */

import { useAuthStore } from '@/lib/store'

const LAST_ROUTE_KEY = 'rconnectx:last-route'
const SCROLL_PREFIX = 'rconnectx:scroll:'
const SESSION_EXPIRED_KEY = 'rconnectx:session-expired'

export function saveLastRoute(path: string): void {
  if (typeof window === 'undefined' || !path || path.startsWith('/login')) return
  try {
    sessionStorage.setItem(LAST_ROUTE_KEY, path)
  } catch {
    // ignore quota errors
  }
}

export function getLastRoute(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return sessionStorage.getItem(LAST_ROUTE_KEY)
  } catch {
    return null
  }
}

export function consumeLastRoute(): string | null {
  const route = getLastRoute()
  if (route && typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(LAST_ROUTE_KEY)
    } catch {
      // ignore
    }
  }
  return route
}

export function markSessionExpired(): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(SESSION_EXPIRED_KEY, '1')
  } catch {
    // ignore
  }
}

export function consumeSessionExpiredFlag(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const value = sessionStorage.getItem(SESSION_EXPIRED_KEY)
    if (value) {
      sessionStorage.removeItem(SESSION_EXPIRED_KEY)
      return true
    }
  } catch {
    // ignore
  }
  return false
}

export function saveScrollPosition(path: string, y: number): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(`${SCROLL_PREFIX}${path}`, String(Math.round(y)))
  } catch {
    // ignore
  }
}

export function restoreScrollPosition(path: string): void {
  if (typeof window === 'undefined') return
  try {
    const raw = sessionStorage.getItem(`${SCROLL_PREFIX}${path}`)
    if (!raw) return
    const y = Number.parseInt(raw, 10)
    if (Number.isFinite(y)) {
      requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'auto' }))
    }
  } catch {
    // ignore
  }
}

export function waitForAuthStoreHydration(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve()
      return
    }
    if (useAuthStore.persist.hasHydrated()) {
      resolve()
      return
    }
    const unsub = useAuthStore.persist.onFinishHydration(() => {
      unsub()
      resolve()
    })
  })
}
