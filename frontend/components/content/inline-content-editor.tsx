'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

interface InlineContentEditorProps {
  initialContent: string
  onSave: (content: string) => void | Promise<void>
  onCancel: () => void
  saving?: boolean
  minRows?: number
}

export function InlineContentEditor({
  initialContent,
  onSave,
  onCancel,
  saving = false,
  minRows = 3,
}: InlineContentEditorProps) {
  const [value, setValue] = useState(initialContent)

  return (
    <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={minRows}
        className="text-sm bg-secondary/30 resize-y min-h-[72px]"
        disabled={saving}
      />
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={saving || !value.trim()}
          onClick={() => void onSave(value.trim())}
        >
          {saving ? 'Saving...' : 'Save'}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
