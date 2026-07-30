'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  Users,
  Megaphone,
  Pin,
  Radio,
  ShieldCheck,
  Share2,
  Flag,
  Calendar,
  BarChart3,
  Settings,
  LogOut,
  Flame,
  School,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BackButton } from '@/components/navigation/back-button'
import { shouldShowBackButton } from '@/lib/auth/routes'
import { useAuthStore } from '@/lib/store'
import { useLogout } from '@/lib/hooks/use-logout'
import { cn } from '@/lib/utils'

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { href: '/admin/broadcast', label: 'Broadcast Center', icon: Radio },
  { href: '/admin/content', label: 'Content Center', icon: Pin },
  { href: '/admin/verification', label: 'Verification', icon: ShieldCheck },
  { href: '/admin/schools', label: 'Schools', icon: School },
  { href: '/admin/referrals', label: 'Referrals', icon: Share2 },
  { href: '/admin/reports', label: 'Reports', icon: Flag },
  { href: '/admin/sessions', label: 'Sessions', icon: Calendar },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/streaks', label: 'Streak Leaderboard', icon: Flame },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
]

export function AdminShell({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <aside className="w-64 border-r border-sidebar-border bg-sidebar flex flex-col shrink-0">
        <div className="p-5 border-b border-sidebar-border">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-medium">RConnectX</p>
          <h1 className="text-lg font-semibold tracking-tight text-foreground mt-1">Admin Console</h1>
          <p className="text-xs text-muted-foreground mt-1 truncate">{user?.email}</p>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {ADMIN_NAV.map((item) => {
            const active = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href))
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-[14px] text-sm font-medium transition-all duration-200',
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-sidebar-accent',
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="p-3 border-t border-sidebar-border space-y-2">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => router.push('/dashboard')}
          >
            User App
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-muted-foreground"
            onClick={() => void logout()}
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 px-4 pt-3 pb-2">
          <div className="h-14 border border-border bg-card/90 backdrop-blur-xl shadow-nav rounded-[20px] flex items-center gap-3 px-4">
            {shouldShowBackButton(pathname) && (
              <BackButton
                className="text-muted-foreground hover:text-foreground hover:bg-muted"
                fallbackHref="/admin"
              />
            )}
            <h2 className="text-lg font-semibold tracking-tight text-foreground truncate">{title}</h2>
          </div>
        </header>
        <div className="p-6">{children}</div>
      </main>
    </div>
  )
}

export function AdminMetricCard({
  label,
  value,
}: {
  label: string
  value: number | string
}) {
  return (
    <div className="rounded-[20px] border border-border bg-card shadow-card p-5 transition-shadow hover:shadow-md">
      <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium">{label}</p>
      <p className="text-2xl font-semibold tracking-tight text-foreground mt-2">{value}</p>
    </div>
  )
}
