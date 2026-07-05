'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { authAPI } from '@/services/api'
import { useAuthStore } from '@/lib/store'
import { markSessionExpired, waitForAuthStoreHydration } from '@/lib/auth/session'
import { setAuthBootstrapping } from '@/lib/auth/bootstrap'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthContextValue {
  status: AuthStatus
  isReady: boolean
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextValue>({
  status: 'loading',
  isReady: false,
  isAuthenticated: false,
})

export function useAuth(): AuthContextValue {
  return useContext(AuthContext)
}

/** @deprecated Use useAuth().isReady instead */
export function useAuthHydrated(): boolean {
  return useAuth().isReady
}

function mapUserFromResponse(data: unknown): Parameters<ReturnType<typeof useAuthStore.getState>['setUser']>[0] {
  const payload = data as { user?: Record<string, unknown> }
  const u = payload.user ?? (data as Record<string, unknown>)
  return {
    id: String(u.id),
    name: String(u.name ?? ''),
    email: String(u.email ?? ''),
    avatar: (u.avatar as string | null | undefined) ?? null,
    role: String(u.role ?? ''),
    platform_role: String(u.platform_role ?? 'USER'),
    is_verified: Boolean(u.is_verified),
    skills: (u.skills as string[] | undefined) ?? [],
    bio: (u.bio as string | null | undefined) ?? null,
    current_streak: Number(u.current_streak ?? 0),
    longest_streak: Number(u.longest_streak ?? 0),
    last_active_date: (u.last_active_date as string | null | undefined) ?? null,
    streak_started_at: (u.streak_started_at as string | null | undefined) ?? null,
  }
}

function readTokenFromStorage(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem('auth-storage')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: { token?: string } }
    return parsed.state?.token ?? null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const setUser = useAuthStore((s) => s.setUser)
  const logout = useAuthStore((s) => s.logout)

  const clearSession = useCallback(
    (showExpiredToast: boolean) => {
      logout()
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth-storage')
      }
      setStatus('unauthenticated')
      if (showExpiredToast) {
        markSessionExpired()
        toast.error('Your session has expired. Please sign in again.')
      }
    },
    [logout]
  )

  const validateSession = useCallback(async () => {
    setAuthBootstrapping(true)
    setStatus('loading')

    try {
      await waitForAuthStoreHydration()

      let token = useAuthStore.getState().token
      if (!token) {
        token = readTokenFromStorage()
        if (token) {
          const refreshToken = useAuthStore.getState().refreshToken
          useAuthStore.getState().setTokens(token, refreshToken ?? '')
        }
      }

      if (!token) {
        setStatus('unauthenticated')
        return
      }

      // Trust cached user while validating so protected pages don't flash login
      const cachedUser = useAuthStore.getState().user
      if (cachedUser) {
        setStatus('authenticated')
      }

      try {
        const { data } = await authAPI.me()
        setUser(mapUserFromResponse(data))
        setStatus('authenticated')
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 401) {
          clearSession(true)
          return
        }
        // Network/server errors: keep stored session
        if (cachedUser || token) {
          setStatus('authenticated')
        } else {
          setStatus('unauthenticated')
        }
      }
    } finally {
      setAuthBootstrapping(false)
    }
  }, [clearSession, setUser])

  useEffect(() => {
    void validateSession()
  }, [validateSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      isReady: status !== 'loading',
      isAuthenticated: status === 'authenticated',
    }),
    [status]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
