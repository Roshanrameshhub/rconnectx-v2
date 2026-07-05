'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { isAxiosError } from 'axios'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { authAPI } from '@/services/api'
import { useAuthStore, type AuthUser } from '@/lib/store'
import { markSessionExpired, waitForAuthStoreHydration } from '@/lib/auth/session'
import { setAuthBootstrapping } from '@/lib/auth/bootstrap'
import { registerSessionClearedHandler } from '@/lib/auth/session-events'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthContextValue {
  status: AuthStatus
  /** @deprecated Use authLoading — inverse of isReady */
  isReady: boolean
  authLoading: boolean
  isAuthenticated: boolean
  user: AuthUser | null
  token: string | null
  login: (user: AuthUser, accessToken: string, refreshToken: string) => void
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function mapUserFromResponse(data: unknown): AuthUser {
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

function readRefreshTokenFromStorage(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem('auth-storage')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: { refreshToken?: string } }
    return parsed.state?.refreshToken ?? null
  } catch {
    return null
  }
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

/** @deprecated Use useAuth().isReady instead */
export function useAuthHydrated(): boolean {
  return useAuth().isReady
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<AuthStatus>('loading')
  const user = useAuthStore((s) => s.user)
  const token = useAuthStore((s) => s.token)
  const storeSetAuth = useAuthStore((s) => s.setAuth)
  const storeLogout = useAuthStore((s) => s.logout)
  const bootstrapStarted = useRef(false)

  const clearSession = useCallback(
    (showExpiredToast: boolean) => {
      storeLogout()
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth-storage')
      }
      queryClient.clear()
      setStatus('unauthenticated')
      if (showExpiredToast) {
        markSessionExpired()
        toast.error('Your session has expired. Please sign in again.')
      }
    },
    [queryClient, storeLogout]
  )

  const login = useCallback(
    (nextUser: AuthUser, accessToken: string, refreshToken: string) => {
      storeSetAuth(nextUser, accessToken, refreshToken)
      setStatus('authenticated')
    },
    [storeSetAuth]
  )

  const logout = useCallback(() => {
    storeLogout()
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth-storage')
    }
    queryClient.clear()
    setStatus('unauthenticated')
  }, [queryClient, storeLogout])

  const refreshUser = useCallback(async () => {
    const { data } = await authAPI.me()
    const nextUser = mapUserFromResponse(data)
    const currentToken = useAuthStore.getState().token
    const currentRefresh = useAuthStore.getState().refreshToken
    if (currentToken) {
      storeSetAuth(nextUser, currentToken, currentRefresh ?? '')
    }
    setStatus('authenticated')
  }, [storeSetAuth])

  const bootstrapAuth = useCallback(async () => {
    setAuthBootstrapping(true)

    try {
      await waitForAuthStoreHydration()

      let accessToken = useAuthStore.getState().token
      let refreshToken = useAuthStore.getState().refreshToken

      if (!accessToken) {
        accessToken = readTokenFromStorage()
        refreshToken = refreshToken ?? readRefreshTokenFromStorage()
        if (accessToken) {
          useAuthStore.getState().setTokens(accessToken, refreshToken ?? '')
        }
      }

      if (!accessToken) {
        setStatus('unauthenticated')
        return
      }

      const cachedUser = useAuthStore.getState().user
      if (cachedUser) {
        setStatus('authenticated')
      }

      try {
        const { data } = await authAPI.me()
        const nextUser = mapUserFromResponse(data)
        storeSetAuth(nextUser, accessToken, refreshToken ?? useAuthStore.getState().refreshToken ?? '')
        setStatus('authenticated')
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 401) {
          clearSession(false)
          return
        }
        if (cachedUser || accessToken) {
          setStatus('authenticated')
        } else {
          setStatus('unauthenticated')
        }
      }
    } finally {
      setAuthBootstrapping(false)
    }
  }, [clearSession, storeSetAuth])

  useEffect(() => {
    if (bootstrapStarted.current) return
    bootstrapStarted.current = true
    void bootstrapAuth()
  }, [bootstrapAuth])

  useEffect(() => {
    return registerSessionClearedHandler(() => {
      setStatus('unauthenticated')
    })
  }, [])

  const authLoading = status === 'loading'

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      isReady: !authLoading,
      authLoading,
      isAuthenticated: status === 'authenticated',
      user,
      token,
      login,
      logout,
      refreshUser,
    }),
    [status, authLoading, user, token, login, logout, refreshUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
