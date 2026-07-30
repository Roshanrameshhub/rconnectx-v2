'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BookOpen,
  Briefcase,
  Code2,
  FileUp,
  GraduationCap,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  Rocket,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import {
  AI_ASSISTANTS,
  askHomeworkHelp,
  loadChatSessions,
  saveChatSessions,
  uploadRagDocument,
  type AiAssistantId,
  type ChatMessage,
  type ChatSession,
} from '@/services/ai-hub'

const ASSISTANT_ICON: Record<AiAssistantId, typeof GraduationCap> = {
  student: GraduationCap,
  founder: Rocket,
  developer: Code2,
  career: Briefcase,
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function titleFromText(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean || 'New chat'
}

export default function AIHelperPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [assistantId, setAssistantId] = useState<AiAssistantId>('student')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [hydrated, setHydrated] = useState(false)
  const [ragName, setRagName] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const assistant = useMemo(
    () => AI_ASSISTANTS.find((a) => a.id === assistantId) ?? AI_ASSISTANTS[0],
    [assistantId],
  )

  const active = useMemo(
    () => sessions.find((s) => s.id === activeId) ?? null,
    [sessions, activeId],
  )

  useEffect(() => {
    const stored = loadChatSessions()
    setSessions(stored)
    if (stored[0]) {
      setActiveId(stored[0].id)
      setAssistantId(stored[0].assistantId)
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    saveChatSessions(sessions)
  }, [sessions, hydrated])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [active?.messages.length, sending])

  const createSession = (nextAssistant: AiAssistantId = assistantId) => {
    const session: ChatSession = {
      id: uid(),
      title: 'New chat',
      assistantId: nextAssistant,
      messages: [],
      updatedAt: new Date().toISOString(),
    }
    setSessions((prev) => [session, ...prev])
    setActiveId(session.id)
    setAssistantId(nextAssistant)
    setInput('')
  }

  const deleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id)
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null)
        if (next[0]) setAssistantId(next[0].assistantId)
      }
      return next
    })
  }

  const ensureSession = (): string => {
    if (activeId) return activeId
    const id = uid()
    const session: ChatSession = {
      id,
      title: 'New chat',
      assistantId,
      messages: [],
      updatedAt: new Date().toISOString(),
    }
    setSessions((prev) => [session, ...prev])
    setActiveId(id)
    return id
  }

  const sendMessage = async (raw?: string) => {
    const text = (raw ?? input).trim()
    if (!text || sending) return

    const sessionId = ensureSession()
    const userMsg: ChatMessage = {
      id: uid(),
      role: 'user',
      content: text,
      assistantId,
      createdAt: new Date().toISOString(),
    }

    setInput('')
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              title: s.messages.length === 0 ? titleFromText(text) : s.title,
              assistantId,
              messages: [...s.messages, userMsg],
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    )

    setSending(true)
    try {
      // Uses existing POST /api/ai/homework-help only — subject + prefix for assistant flavor
      const data = await askHomeworkHelp({
        question: `${assistant.promptPrefix}${text}`,
        subject: assistant.subject,
      })

      const reply =
        data.success && data.answer
          ? data.answer
          : data.error || 'Could not get a response from AI.'

      const assistantMsg: ChatMessage = {
        id: uid(),
        role: 'assistant',
        content: reply,
        assistantId,
        createdAt: new Date().toISOString(),
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                messages: [...s.messages, assistantMsg],
                updatedAt: new Date().toISOString(),
              }
            : s,
        ),
      )
    } catch {
      toast.error('AI service unavailable', {
        description: 'Check that the backend is running and you are signed in.',
      })
      const errMsg: ChatMessage = {
        id: uid(),
        role: 'assistant',
        content: 'Sorry — I could not reach the AI service. Please try again.',
        assistantId,
        createdAt: new Date().toISOString(),
      }
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, messages: [...s.messages, errMsg], updatedAt: new Date().toISOString() }
            : s,
        ),
      )
    } finally {
      setSending(false)
    }
  }

  const onPickFile = async (file: File | undefined) => {
    if (!file) return
    setRagName(file.name)
    try {
      // TODO: Wire when POST /api/ai/documents (or RAG) exists
      await uploadRagDocument(file)
    } catch {
      toast.message('Document chat coming soon', {
        description:
          'Upload UI is ready. Backend RAG endpoint is not connected yet — your file was not sent.',
      })
    }
  }

  return (
    <AppShell>
      <div className="flex h-[calc(100dvh-7.5rem)] min-h-[520px] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[var(--shadow-soft)] lg:h-[calc(100dvh-8rem)]">
        {/* History */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-border/50 bg-secondary/20 md:flex">
          <div className="border-b border-border/50 p-3">
            <Button
              className="w-full gap-2"
              size="sm"
              onClick={() => createSession(assistantId)}
            >
              <MessageSquarePlus className="size-4" />
              New chat
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {!hydrated ? (
              <p className="px-2 py-4 text-xs text-muted-foreground">Loading…</p>
            ) : sessions.length === 0 ? (
              <p className="px-2 py-4 text-xs text-muted-foreground">
                No conversations yet. Ask anything to start.
              </p>
            ) : (
              <ul className="space-y-1">
                {sessions.map((s) => {
                  const Icon = ASSISTANT_ICON[s.assistantId]
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(s.id)
                          setAssistantId(s.assistantId)
                        }}
                        className={cn(
                          'group flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left transition-colors',
                          activeId === s.id
                            ? 'bg-primary/10 text-foreground'
                            : 'hover:bg-secondary/70 text-muted-foreground hover:text-foreground',
                        )}
                      >
                        <Icon className="mt-0.5 size-3.5 shrink-0 opacity-70" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-xs font-medium leading-snug">
                            {s.title}
                          </span>
                        </span>
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteSession(s.id)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.stopPropagation()
                              deleteSession(s.id)
                            }
                          }}
                          className="rounded-md p-1 opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                          aria-label="Delete chat"
                        >
                          <Trash2 className="size-3" />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div className="border-t border-border/50 p-3">
            <Link
              href="/dictionary"
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground"
            >
              <BookOpen className="size-3.5" />
              Open Dictionary
            </Link>
          </div>
        </aside>

        {/* Main workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Assistants */}
          <div className="border-b border-border/50 bg-gradient-to-r from-primary/[0.06] via-sky-500/[0.04] to-violet-500/[0.06] px-4 py-3 sm:px-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                  <Sparkles className="size-4" />
                </div>
                <div>
                  <h1 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                    AI Hub
                  </h1>
                  <p className="text-[11px] text-muted-foreground sm:text-xs">
                    Specialized assistants · powered by your study AI
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 md:hidden"
                onClick={() => createSession(assistantId)}
              >
                <MessageSquarePlus className="size-3.5" />
                New
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {AI_ASSISTANTS.map((a) => {
                const Icon = ASSISTANT_ICON[a.id]
                const selected = assistantId === a.id
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setAssistantId(a.id)
                      if (!active || active.messages.length > 0) {
                        createSession(a.id)
                      } else if (activeId) {
                        setSessions((prev) =>
                          prev.map((s) =>
                            s.id === activeId ? { ...s, assistantId: a.id } : s,
                          ),
                        )
                      }
                    }}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                      selected
                        ? 'border-primary/40 bg-white shadow-sm ring-1 ring-primary/20'
                        : 'border-border/50 bg-white/60 hover:border-primary/25 hover:bg-white',
                    )}
                  >
                    <div className="mb-1 flex items-center gap-1.5">
                      <Icon
                        className={cn(
                          'size-3.5',
                          selected ? 'text-primary' : 'text-muted-foreground',
                        )}
                      />
                      <span className="text-xs font-semibold text-foreground">{a.label}</span>
                    </div>
                    <p className="line-clamp-2 text-[10px] leading-snug text-muted-foreground sm:text-[11px]">
                      {a.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Messages */}
          <div className="relative flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.05),_transparent_55%)]"
            />
            <div className="relative mx-auto max-w-3xl space-y-4">
              {!active || active.messages.length === 0 ? (
                <EmptyWorkspace
                  assistantLabel={assistant.label}
                  prompts={assistant.prompts}
                  onPrompt={(p) => void sendMessage(p)}
                />
              ) : (
                <AnimatePresence initial={false}>
                  {active.messages.map((m) => (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={cn(
                        'flex',
                        m.role === 'user' ? 'justify-end' : 'justify-start',
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[92%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%]',
                          m.role === 'user'
                            ? 'bg-primary text-primary-foreground shadow-sm'
                            : 'border border-border/60 bg-white text-foreground shadow-[var(--shadow-xs)]',
                        )}
                      >
                        {m.role === 'assistant' && (
                          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-primary">
                            <Sparkles className="size-3" />
                            {AI_ASSISTANTS.find((a) => a.id === m.assistantId)?.label ?? 'AI'}
                          </div>
                        )}
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {sending && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl border border-border/60 bg-white px-4 py-3 text-sm text-muted-foreground shadow-[var(--shadow-xs)]">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    Thinking…
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Composer */}
          <div className="border-t border-border/50 bg-white/80 px-4 py-3 backdrop-blur-sm sm:px-5">
            <div className="mx-auto max-w-3xl">
              {ragName && (
                <div className="mb-2 flex items-center gap-2">
                  <Badge variant="secondary" className="gap-1 font-normal">
                    <Paperclip className="size-3" />
                    {ragName}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">
                    attached locally · RAG not connected
                  </span>
                </div>
              )}
              <div className="flex items-end gap-2 rounded-2xl border border-border/60 bg-secondary/20 p-2 shadow-[var(--shadow-xs)] focus-within:border-primary/35 focus-within:ring-2 focus-within:ring-primary/15">
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.txt,.md,.doc,.docx"
                  onChange={(e) => void onPickFile(e.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-muted-foreground"
                  title="Attach document (coming soon)"
                  onClick={() => fileRef.current?.click()}
                >
                  <FileUp className="size-4" />
                </Button>
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Ask ${assistant.label}…`}
                  rows={1}
                  className="min-h-[44px] max-h-32 flex-1 resize-none border-0 bg-transparent px-1 py-2.5 shadow-none focus-visible:ring-0"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void sendMessage()
                    }
                  }}
                />
                <Button
                  size="icon"
                  className="shrink-0"
                  disabled={sending || !input.trim()}
                  onClick={() => void sendMessage()}
                  aria-label="Send"
                >
                  {sending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                </Button>
              </div>
              <p className="mt-2 text-center text-[10px] text-muted-foreground">
                Uses existing homework AI · Enter to send · Shift+Enter for newline
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}

function EmptyWorkspace({
  assistantLabel,
  prompts,
  onPrompt,
}: {
  assistantLabel: string
  prompts: string[]
  onPrompt: (p: string) => void
}) {
  return (
    <div className="flex flex-col items-center px-2 py-10 text-center sm:py-16">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-sky-500 text-white shadow-lg shadow-primary/20"
      >
        <Sparkles className="size-6" />
      </motion.div>
      <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
        Chat with {assistantLabel}
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
        Ask questions, get structured help, and keep conversations on this device.
      </p>
      <div className="mt-8 grid w-full max-w-lg gap-2 sm:grid-cols-1">
        {prompts.map((p, i) => (
          <motion.button
            key={p}
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 * i, duration: 0.25 }}
            onClick={() => onPrompt(p)}
            className="rounded-xl border border-border/60 bg-white px-4 py-3 text-left text-sm text-foreground shadow-[var(--shadow-xs)] transition-all hover:border-primary/30 hover:shadow-sm"
          >
            {p}
          </motion.button>
        ))}
      </div>
    </div>
  )
}
