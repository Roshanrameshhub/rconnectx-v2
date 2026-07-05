'use client'

import { useState } from 'react'
import { useAuthStore } from '@/lib/store'
import { getApiBaseUrl } from '@/lib/config/api'
import { ToolPageShell } from '@/components/layout/tool-page-shell'

export default function AIHelperPage() {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const token = useAuthStore((s) => s.token)
  const baseUrl = getApiBaseUrl()

  const askAI = async () => {
    if (!question.trim()) return

    setLoading(true)
    setAnswer('')

    try {
      const res = await fetch(`${baseUrl}/ai/homework-help`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question: question.trim() }),
      })

      if (res.ok) {
        const data = await res.json()
        if (data.success) {
          setAnswer(data.answer)
        } else {
          setAnswer('Error: ' + (data.error || 'Could not get response'))
        }
      } else {
        setAnswer('Error: Server returned ' + res.status)
      }
    } catch {
      setAnswer('Error: Could not connect to AI service')
    } finally {
      setLoading(false)
    }
  }

  return (
    <ToolPageShell title="AI Homework Helper" description="Get AI assistance for homework and studies">
      <div className="glass-card p-6">
        <textarea
          className="w-full p-4 border border-border/50 rounded-lg bg-background min-h-[120px] text-foreground"
          placeholder="Ask me anything about your homework..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void askAI()
            }
          }}
        />
        <button
          onClick={() => void askAI()}
          disabled={loading || !question.trim()}
          className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Thinking...' : 'Ask AI'}
        </button>

        {answer && (
          <div className="mt-6 p-4 rounded-lg bg-secondary/30 border border-border/40">
            <h3 className="font-semibold mb-2 text-foreground">Answer:</h3>
            <p className="whitespace-pre-wrap text-foreground/90">{answer}</p>
          </div>
        )}
      </div>
    </ToolPageShell>
  )
}
