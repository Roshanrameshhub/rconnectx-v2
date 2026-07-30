import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard,
  Rss,
  Network,
  Sparkles,
  Briefcase,
  Globe2,
  User,
  MessageSquare,
  Bell,
  Search,
  Settings,
  School,
  BookOpen,
  Newspaper,
  Github,
  Users,
  Calendar,
  Bookmark,
  Bug,
  Plus,
  PenSquare,
  Building2,
  Rocket,
  LogOut,
} from 'lucide-react'

export type AppNavItem = {
  icon: LucideIcon
  label: string
  href: string
  keywords?: string[]
}

/** Primary sidebar destinations — Phase 1 shell */
export const PRIMARY_NAV: AppNavItem[] = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/dashboard', keywords: ['home', 'overview'] },
  { icon: Rss, label: 'Feed', href: '/feed', keywords: ['posts', 'social'] },
  { icon: Network, label: 'Network', href: '/network', keywords: ['people', 'connections'] },
  { icon: Sparkles, label: 'AI Hub', href: '/ai-helper', keywords: ['ai', 'assistant', 'homework', 'chat', 'tutor'] },
  { icon: Briefcase, label: 'Sessions', href: '/sessions', keywords: ['meetings', 'events', 'webinars', 'schedule', 'mentorship'] },
  { icon: Globe2, label: 'Ecosystem', href: '/ecosystem', keywords: ['startups', 'opportunities', 'hackathons', 'funding', 'hiring'] },
  { icon: User, label: 'Profile', href: '/profile', keywords: ['account', 'me'] },
]

/** Quick create actions (existing routes only) */
export const CREATE_ACTIONS: AppNavItem[] = [
  { icon: PenSquare, label: 'Create post', href: '/feed', keywords: ['compose', 'write'] },
  { icon: Calendar, label: 'New session', href: '/sessions', keywords: ['event', 'webinar'] },
  { icon: Users, label: 'New community', href: '/communities/new', keywords: ['group'] },
  { icon: Rocket, label: 'New startup', href: '/startups/new', keywords: ['company'] },
  { icon: Building2, label: 'Ecosystem listing', href: '/ecosystem/new', keywords: ['opportunity'] },
]

/** Secondary destinations for command palette */
export const SECONDARY_NAV: AppNavItem[] = [
  { icon: MessageSquare, label: 'Messages', href: '/messages', keywords: ['chat', 'inbox', 'dm'] },
  { icon: Bell, label: 'Notifications', href: '/notifications', keywords: ['alerts'] },
  { icon: Search, label: 'Search', href: '/search', keywords: ['find', 'discover'] },
  { icon: Newspaper, label: 'News', href: '/news', keywords: ['articles', 'tech'] },
  { icon: Github, label: 'GitHub', href: '/github', keywords: ['issues', 'repos', 'code'] },
  { icon: Users, label: 'Communities', href: '/community', keywords: ['groups'] },
  { icon: School, label: 'School ERP', href: '/school', keywords: ['education', 'classes'] },
  { icon: BookOpen, label: 'Dictionary', href: '/dictionary', keywords: ['define', 'words'] },
  { icon: Bookmark, label: 'Saved', href: '/saved', keywords: ['bookmarks'] },
  { icon: Settings, label: 'Settings', href: '/profile/settings', keywords: ['preferences', 'account'] },
  { icon: Bug, label: 'Report a bug', href: '/bugs', keywords: ['issue', 'feedback'] },
]

export const COMMAND_RECENT_KEY = 'rconnectx-cmdk-recent'

export function loadRecentQueries(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(COMMAND_RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8) : []
  } catch {
    return []
  }
}

export function pushRecentQuery(query: string) {
  if (typeof window === 'undefined') return
  const q = query.trim()
  if (!q) return
  const next = [q, ...loadRecentQueries().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8)
  localStorage.setItem(COMMAND_RECENT_KEY, JSON.stringify(next))
}

export { Plus, LogOut, Settings }
