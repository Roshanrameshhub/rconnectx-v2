'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, Search } from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command'
import {
  CREATE_ACTIONS,
  PRIMARY_NAV,
  SECONDARY_NAV,
  loadRecentQueries,
  pushRecentQuery,
} from '@/lib/navigation/app-nav'

type CommandPaletteProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter()
  const [recent, setRecent] = useState<string[]>([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (open) {
      setRecent(loadRecentQueries())
      setQuery('')
    }
  }, [open])

  const go = useCallback(
    (href: string, label?: string) => {
      if (query.trim()) pushRecentQuery(query)
      else if (label) pushRecentQuery(label)
      onOpenChange(false)
      router.push(href)
    },
    [onOpenChange, query, router],
  )

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command palette"
      description="Search navigation, actions, and recent queries"
      className="rounded-[20px] border-border shadow-xl sm:max-w-xl"
      showCloseButton={false}
    >
      <CommandInput
        placeholder="Search pages, actions, or jump anywhere…"
        value={query}
        onValueChange={setQuery}
        className="h-12 text-[15px]"
      />
      <CommandList className="max-h-[min(420px,60vh)]">
        <CommandEmpty className="py-10 text-sm text-muted-foreground">
          No results. Try “feed”, “AI”, or “messages”.
        </CommandEmpty>

        {recent.length > 0 && (
          <CommandGroup heading="Recent">
            {recent.map((item) => (
              <CommandItem
                key={item}
                value={`recent ${item}`}
                onSelect={() => {
                  setQuery(item)
                }}
                className="rounded-[10px] py-2.5"
              >
                <Clock className="text-muted-foreground" />
                <span>{item}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        <CommandGroup heading="Navigate">
          {PRIMARY_NAV.map(({ icon: Icon, label, href, keywords }) => (
            <CommandItem
              key={href}
              value={`${label} ${keywords?.join(' ') ?? ''} ${href}`}
              onSelect={() => go(href, label)}
              className="rounded-[10px] py-2.5"
            >
              <Icon className="text-primary" />
              <span>{label}</span>
              <CommandShortcut className="hidden sm:inline">{href}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Create">
          {CREATE_ACTIONS.map(({ icon: Icon, label, href, keywords }) => (
            <CommandItem
              key={href + label}
              value={`${label} create ${keywords?.join(' ') ?? ''}`}
              onSelect={() => go(href, label)}
              className="rounded-[10px] py-2.5"
            >
              <Icon className="text-brand-violet" />
              <span>{label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="More">
          {SECONDARY_NAV.map(({ icon: Icon, label, href, keywords }) => (
            <CommandItem
              key={href}
              value={`${label} ${keywords?.join(' ') ?? ''} ${href}`}
              onSelect={() => go(href, label)}
              className="rounded-[10px] py-2.5"
            >
              <Icon />
              <span>{label}</span>
            </CommandItem>
          ))}
          <CommandItem
            value="search discover"
            onSelect={() => go('/search', 'Search')}
            className="rounded-[10px] py-2.5"
          >
            <Search />
            <span>Open full search</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
      <div className="flex items-center gap-3 border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">↑↓</kbd>
          navigate
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">↵</kbd>
          open
        </span>
        <span className="ml-auto inline-flex items-center gap-1">
          <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">esc</kbd>
          close
        </span>
      </div>
    </CommandDialog>
  )
}

/** Global Cmd/Ctrl+K listener — mount once inside AppShell */
export function useCommandPaletteHotkey(onOpen: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onOpen])
}
