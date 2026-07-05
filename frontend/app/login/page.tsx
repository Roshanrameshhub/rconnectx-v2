'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button'
import { EmailVerificationPrompt } from '@/components/auth/email-verification-prompt'
import { Sparkles, ArrowRight, Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { authAPI, getErrorMessage } from '@/services/api'
import { useAuthStore } from '@/lib/store'
import { getPostLoginPath } from '@/lib/auth-utils'
import { persistStreakEvent } from '@/lib/streak'
import { consumeSessionExpiredFlag } from '@/lib/auth/session'
import { useAuth } from '@/lib/providers/auth-provider'

export default function LoginPage() {
  const router = useRouter()
  const setAuth = useAuthStore((s) => s.setAuth)
  const { isReady, isAuthenticated } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [needsVerification, setNeedsVerification] = useState(false)
  const [formData, setFormData] = useState({ email: '', password: '' })

  useEffect(() => {
    if (consumeSessionExpiredFlag()) {
      toast.error('Your session has expired. Please sign in again.')
    }
  }, [])

  useEffect(() => {
    if (!isReady || !isAuthenticated) return
    const user = useAuthStore.getState().user
    router.replace(user?.platform_role === 'SUPER_ADMIN' ? '/admin' : '/dashboard')
  }, [isReady, isAuthenticated, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setNeedsVerification(false)
    try {
      const { data } = await authAPI.login(formData)
      const u = data.user
      setAuth(
        {
          id: String(u.id),
          name: u.name,
          email: u.email,
          avatar: u.avatar,
          role: u.role,
          platform_role: u.platform_role ?? 'USER',
          skills: u.skills || [],
          bio: u.bio,
          current_streak: u.current_streak ?? 0,
          longest_streak: u.longest_streak ?? 0,
          last_active_date: u.last_active_date ?? null,
          streak_started_at: u.streak_started_at ?? null,
        },
        data.access_token,
        data.refresh_token
      )
      persistStreakEvent(data.streak_event)
      router.push(getPostLoginPath({ platform_role: u.platform_role, country: u.country }))
    } catch (err) {
      const errorMessage = getErrorMessage(err)
      setError(errorMessage)
      if (errorMessage.toLowerCase().includes('verify your email')) {
        setNeedsVerification(true)
      }
      console.error('Login error:', err)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold">RConnectX</span>
          </Link>
          <h1 className="text-2xl font-bold mb-2">Welcome back</h1>
          <p className="text-muted-foreground">Sign in to continue</p>
        </div>

        <div className="glass-card p-8">
          {needsVerification ? (
            <div className="space-y-6">
              <EmailVerificationPrompt email={formData.email} />
              <p className="text-sm text-muted-foreground">
                Already verified?{' '}
                <button
                  type="button"
                  className="text-primary font-medium"
                  onClick={() => {
                    setNeedsVerification(false)
                    setError('')
                  }}
                >
                  Try signing in again
                </button>
              </p>
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && <p className="text-sm text-destructive text-center">{error}</p>}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="pl-10 h-12"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link href="/forgot-password" className="text-sm text-primary hover:text-primary/80">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="pl-10 pr-10 h-12"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full h-12 glow-primary" disabled={isLoading}>
              {isLoading ? 'Signing in…' : (
                <span className="flex items-center gap-2">
                  Sign in <ArrowRight className="w-5 h-5" />
                </span>
              )}
            </Button>
          </form>
          )}
          {!needsVerification && (
          <>
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border/50" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
            </div>
          </div>
          <GoogleSignInButton label="Continue with Google" />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="text-primary font-medium">
              Sign up
            </Link>
          </p>
          </>
          )}
        </div>
      </div>
    </div>
  )
}
