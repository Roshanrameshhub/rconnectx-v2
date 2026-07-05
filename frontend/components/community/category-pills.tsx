'use client'

import { cn } from '@/lib/utils'

export interface CategoryPill {
  id: string
  label: string
}

interface CategoryPillsProps {
  categories: CategoryPill[]
  selected: string
  onSelect: (id: string) => void
}

export function CategoryPills({ categories, selected, onSelect }: CategoryPillsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => onSelect(cat.id)}
          className={cn(
            'shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-200',
            selected === cat.id
              ? 'border-primary bg-primary/15 text-primary shadow-sm'
              : 'border-border/50 bg-background/60 text-muted-foreground hover:border-primary/30 hover:text-foreground'
          )}
        >
          {cat.label}
        </button>
      ))}
    </div>
  )
}
