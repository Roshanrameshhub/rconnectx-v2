'use client'

import { useState } from 'react'
import { useAuthStore } from '@/lib/store'
import { getApiBaseUrl } from '@/lib/config/api'
import { ToolPageShell } from '@/components/layout/tool-page-shell'

export default function DictionaryPage() {
  const [word, setWord] = useState('')
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const token = useAuthStore((s) => s.token)

  const searchWord = async () => {
    if (!word.trim()) return

    setLoading(true)
    try {
      const res = await fetch(`${getApiBaseUrl()}/ai/dictionary/define`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ word }),
      })
      const data = await res.json()
      setResult(data)
    } catch {
      setResult({ success: false })
    } finally {
      setLoading(false)
    }
  }

  return (
    <ToolPageShell title="Dictionary" description="Look up definitions, synonyms, and examples">
      <div className="glass-card p-6">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Enter a word..."
            className="flex-1 px-4 py-3 border border-border/50 rounded-lg bg-background text-foreground"
            value={word}
            onChange={(e) => setWord(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void searchWord()}
          />
          <button
            onClick={() => void searchWord()}
            disabled={loading}
            className="px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition disabled:opacity-50"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>

        {result && result.success && (
          <div className="mt-6">
            <h2 className="text-2xl font-bold text-primary">{result.word}</h2>
            {result.definitions?.map((def: any, idx: number) => (
              <div key={idx} className="mt-4 p-4 rounded-lg bg-secondary/30 border border-border/40">
                <p className="text-sm text-muted-foreground">{def.part_of_speech}</p>
                <p className="mt-1 text-foreground">{def.definition}</p>
                {def.example && (
                  <p className="mt-2 text-sm italic text-muted-foreground">&ldquo;{def.example}&rdquo;</p>
                )}
              </div>
            ))}
          </div>
        )}

        {result && !result.success && (
          <p className="mt-4 text-destructive">Word not found. Please try another word.</p>
        )}
      </div>
    </ToolPageShell>
  )
}
