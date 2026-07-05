'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { isProtectedPath } from '@/lib/auth/routes'
import { restoreScrollPosition, saveLastRoute, saveScrollPosition } from '@/lib/auth/session'

export function RouteTracker() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const fullPathRef = useRef('')

  useEffect(() => {
    const search = searchParams.toString()
    const fullPath = search ? `${pathname}?${search}` : pathname
    fullPathRef.current = fullPath

    if (isProtectedPath(pathname)) {
      saveLastRoute(fullPath)
    }

    restoreScrollPosition(fullPath)
  }, [pathname, searchParams])

  useEffect(() => {
    const onScroll = () => {
      saveScrollPosition(fullPathRef.current, window.scrollY)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return null
}
