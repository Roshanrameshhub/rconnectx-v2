'use client'

import { Github, Newspaper, Users } from 'lucide-react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

export type FeedHubTab = 'feed' | 'news' | 'github'

const TABS: { id: FeedHubTab; label: string; icon: typeof Users; hint: string }[] = [
  { id: 'feed', label: 'Feed', icon: Users, hint: 'Posts & updates' },
  { id: 'news', label: 'News', icon: Newspaper, hint: 'Tech intelligence' },
  { id: 'github', label: 'GitHub', icon: Github, hint: 'Collaborate' },
]

type FeedHubTabsProps = {
  value: FeedHubTab
  onChange: (tab: FeedHubTab) => void
  className?: string
}

export function FeedHubTabs({ value, onChange, className }: FeedHubTabsProps) {
  return (
    <motion.div
      className={cn(
        'flex items-center gap-1 p-1.5 rounded-[18px] border border-border bg-card shadow-card w-full sm:w-fit overflow-x-auto',
        className,
      )}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      {TABS.map((tab) => {
        const active = value === tab.id
        const Icon = tab.icon
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-[14px] text-sm font-semibold transition-all whitespace-nowrap',
              active
                ? 'bg-primary/10 text-primary shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/70',
            )}
          >
            <span
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-[10px]',
                active ? 'bg-primary text-primary-foreground' : 'bg-muted',
              )}
            >
              <Icon className="w-4 h-4" />
            </span>
            <span className="flex flex-col items-start leading-tight">
              <span>{tab.label}</span>
              <span className="text-[10px] font-medium text-muted-foreground hidden sm:inline">
                {tab.hint}
              </span>
            </span>
          </button>
        )
      })}
    </motion.div>
  )
}
