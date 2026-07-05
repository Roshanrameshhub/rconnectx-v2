import { hasCompleteLocation } from '@/lib/utils/location'
import { consumeLastRoute } from '@/lib/auth/session'
import { isPublicPath } from '@/lib/auth/routes'

export type PlatformRole = 'USER' | 'SUPER_ADMIN'

export function getPostLoginPath(user: {
  platform_role?: string | null
  country?: string | null
  city?: string | null
  state?: string | null
}): string {
  const lastRoute = consumeLastRoute()
  if (lastRoute && !isPublicPath(lastRoute.split('?')[0] ?? lastRoute)) {
    return lastRoute
  }
  if (user.platform_role === 'SUPER_ADMIN') return '/admin'
  return '/dashboard'
}

export function getGooglePostLoginPath(user: {
  platform_role?: string | null
  country?: string | null
  city?: string | null
  state?: string | null
}): string {
  if (user.platform_role === 'SUPER_ADMIN') return '/admin'
  if (!hasCompleteLocation(user)) return '/profile/complete'
  return '/dashboard'
}
