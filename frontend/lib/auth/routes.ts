/** Route helpers for auth guards and global navigation. */

const EXACT_PUBLIC_PATHS = new Set([
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/suspended',
])

const PUBLIC_PREFIXES = ['/referral']

const NO_BACK_EXACT = new Set(['/', '/dashboard', '/login', '/signup', '/forgot-password', '/reset-password', '/verify-email'])

const NO_BACK_PREFIXES = ['/suspended']

const AUTH_ONLY_PREFIXES = ['/login', '/signup', '/forgot-password', '/reset-password', '/verify-email']

function normalizePath(pathname: string): string {
  if (!pathname) return '/'
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }
  return pathname
}

export function isPublicPath(pathname: string): boolean {
  const path = normalizePath(pathname)
  if (EXACT_PUBLIC_PATHS.has(path)) return true
  return PUBLIC_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

export function isAuthPage(pathname: string): boolean {
  const path = normalizePath(pathname)
  return AUTH_ONLY_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

export function shouldShowBackButton(pathname: string): boolean {
  const path = normalizePath(pathname)
  if (NO_BACK_EXACT.has(path)) return false
  if (NO_BACK_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return false
  }
  return true
}

export function isProtectedPath(pathname: string): boolean {
  return !isPublicPath(pathname)
}
