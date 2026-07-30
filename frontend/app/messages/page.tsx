'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import {
  MoreVertical,
  Paperclip,
  Send,
  Search,
  Check,
  CheckCheck,
  ThumbsUp,
  Flame,
  MessageSquare,
  User,
  Trash2,
  X,
  Mic,
  Sparkles,
  ArrowLeft,
  Loader2,
} from 'lucide-react'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Textarea } from '@/components/ui/textarea'
import { MessageAttachment } from '@/components/social/message-attachment'
import { TypingIndicator } from '@/components/social/typing-indicator'
import { useMessageSocket } from '@/lib/hooks/use-message-socket'
import { usePresence } from '@/lib/hooks/use-presence'
import { messagesAPI, uploadAPI, reactionsAPI } from '@/services/api'
import { FALLBACK_REPLY_SUGGESTIONS, fetchReplySuggestions } from '@/services/ai-reply'
import { useAuthStore } from '@/lib/store'
import { usePresenceStore } from '@/lib/presence-store'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import {
  getLastMessagePreview,
  mapConversation,
  mapConversations,
  mapMessage,
  type ConversationView,
  type MessageView,
} from '@/lib/mappers/messages'
import { getInitials } from '@/lib/utils/format'
import { getMediaUrl } from '@/lib/config/api'
import { ConversationPresence, ConversationOnlineDot } from '@/components/messaging/conversation-presence'
import { toast } from 'sonner'
import { LinkifiedText } from '@/components/content/linkified-text'
import { cn } from '@/lib/utils'

function getConversationIdFromParams(searchParams: URLSearchParams): string | null {
  return (
    searchParams.get('conversation') ||
    searchParams.get('c') ||
    searchParams.get('convId')
  )
}

function MessagesPageContent() {
  useProtectedRoute()
  usePresence()
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const conversationIdFromUrl = getConversationIdFromParams(searchParams)
  const [conversations, setConversations] = useState<ConversationView[]>([])
  const [orphanConversation, setOrphanConversation] = useState<ConversationView | null>(null)
  const [messages, setMessages] = useState<MessageView[]>([])
  const [messageInput, setMessageInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messageReactions, setMessageReactions] = useState<Record<string, string[]>>({})
  const [isTyping, setIsTyping] = useState(false)
  const [typingUser, setTypingUser] = useState<string | null>(null)
  const [uploadingAttachment, setUploadingAttachment] = useState(false)
  const [aiSuggestions, setAiSuggestions] = useState<string[]>(FALLBACK_REPLY_SUGGESTIONS)
  const [aiLoading, setAiLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, isTyping])

  const loadConversations = useCallback(async () => {
    if (!user?.id) return
    try {
      const { data } = await messagesAPI.getConversations()
      const rawList = data.conversations || []
      const peers = rawList.flatMap((conversation: { participants?: Array<{ id: string; is_online?: boolean; last_seen_at?: string | null }> }) =>
        (conversation.participants ?? []).filter((participant) => String(participant.id) !== String(user.id))
      )
      usePresenceStore.getState().mergeFromUsers(
        peers.map((participant: { id: string; is_online?: boolean; last_seen_at?: string | null }) => ({
          id: String(participant.id),
          is_online: participant.is_online,
          last_seen_at: participant.last_seen_at,
        }))
      )
      setConversations(mapConversations(rawList, user.id))
      setLoading(false)
    } catch {
      setConversations([])
      setLoading(false)
      toast.error('Could not load conversations')
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    void loadConversations()
  }, [loadConversations, user?.id])

  const activeConversation = useMemo(() => {
    if (!conversationIdFromUrl) return null
    return (
      conversations.find((c) => c.id === conversationIdFromUrl) ??
      (orphanConversation?.id === conversationIdFromUrl ? orphanConversation : null)
    )
  }, [conversationIdFromUrl, conversations, orphanConversation])

  useEffect(() => {
    if (!conversationIdFromUrl || !user?.id) {
      setOrphanConversation(null)
      return
    }
    if (conversations.some((c) => c.id === conversationIdFromUrl)) {
      setOrphanConversation(null)
      return
    }

    let cancelled = false
    messagesAPI
      .getConversation(conversationIdFromUrl)
      .then((res) => {
        if (cancelled) return
        const raw = res.data.conversation
        if (raw) setOrphanConversation(mapConversation(raw, user.id))
      })
      .catch(() => {
        if (!cancelled) {
          setOrphanConversation(null)
          toast.error('Conversation not found')
          router.replace('/messages')
        }
      })

    return () => {
      cancelled = true
    }
  }, [conversationIdFromUrl, conversations, user?.id, router])

  useEffect(() => {
    if (!activeConversation?.id || !user?.id) {
      setMessages([])
      setMessagesLoading(false)
      return
    }

    let cancelled = false
    setMessages([])
    setMessagesLoading(true)
    messagesAPI
      .getMessages(activeConversation.id)
      .then((res) => {
        if (cancelled) return
        setMessages((res.data.messages || []).map((m: any) => mapMessage(m, user.id)))
        setMessagesLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setMessages([])
        setMessagesLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeConversation?.id, user?.id])

  // AI reply suggestions — UI ready; falls back when endpoint missing
  useEffect(() => {
    if (!activeConversation) {
      setAiSuggestions(FALLBACK_REPLY_SUGGESTIONS)
      return
    }
    let cancelled = false
    setAiLoading(true)
    void fetchReplySuggestions({
      peerName: activeConversation.user.name,
      lastMessages: messages.slice(-5).map((m) => m.content).filter(Boolean),
    })
      .then((suggestions) => {
        if (!cancelled && suggestions.length) setAiSuggestions(suggestions)
      })
      .catch(() => {
        if (!cancelled) setAiSuggestions(FALLBACK_REPLY_SUGGESTIONS)
      })
      .finally(() => {
        if (!cancelled) setAiLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [activeConversation?.id, activeConversation?.user.name, messages.length])

  const handleSocketMessage = useCallback(
    (payload: Record<string, unknown>) => {
      if (!user?.id || !conversationIdFromUrl) return
      const payloadConversationId = String(payload.conversation_id ?? '')
      if (payloadConversationId && payloadConversationId !== conversationIdFromUrl) return
      const mapped = mapMessage(payload as any, user.id)
      setMessages((prev) => (prev.some((m) => m.id === mapped.id) ? prev : [...prev, mapped]))
      void loadConversations()
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    [user?.id, conversationIdFromUrl, loadConversations, queryClient]
  )

  const handleReadReceipt = useCallback(
    (payload: { conversation_id?: string; message_ids?: string[] }) => {
      if (payload.conversation_id && payload.conversation_id !== activeConversation?.id) {
        return
      }
      const ids = new Set(payload.message_ids ?? [])
      if (ids.size === 0) return
      setMessages((prev) =>
        prev.map((m) => (ids.has(m.id) && m.sender === 'me' ? { ...m, read: true } : m))
      )
    },
    [activeConversation?.id]
  )

  useMessageSocket(activeConversation?.id ?? null, handleSocketMessage, handleReadReceipt)

  const openConversation = (conv: ConversationView) => {
    router.push(`/messages?conversation=${conv.id}`)
  }

  const closeConversation = () => {
    router.push('/messages')
  }

  const handleDeleteChat = async () => {
    if (!activeConversation) return
    const deletedId = activeConversation.id
    try {
      await messagesAPI.deleteConversation(deletedId)
      setConversations((prev) => prev.filter((c) => c.id !== deletedId))
      setOrphanConversation(null)
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
      router.push('/messages')
      toast.success('Chat deleted')
    } catch {
      toast.error('Could not delete chat')
    }
  }

  const sendMessage = async (override?: string) => {
    const content = (override ?? messageInput).trim()
    if (!content || !activeConversation) return
    setMessageInput('')
    setIsTyping(false)
    try {
      await messagesAPI.sendMessage(activeConversation.id, content)
      const { data } = await messagesAPI.getMessages(activeConversation.id)
      setMessages((data.messages || []).map((m: any) => mapMessage(m, user!.id)))
      await loadConversations()
    } catch {
      setMessageInput(content)
      toast.error('Failed to send message')
    }
  }

  const filteredConversations = conversations.filter((conv) =>
    conv.user.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const addReactionToMessage = async (messageId: string, reaction: string) => {
    try {
      await reactionsAPI.reactToMessage(messageId, 'like')
      setMessageReactions((prev) => ({
        ...prev,
        [messageId]: [...(prev[messageId] || []), reaction],
      }))
    } catch {
      toast.error('Could not react to message')
    }
  }

  const sendAttachmentMessage = async (file: File) => {
    if (!activeConversation) return
    setUploadingAttachment(true)
    try {
      const { data } = await uploadAPI.uploadFile(file)
      const uploaded = data.file as {
        file_name: string
        file_url: string
        file_size: number
        mime_type: string
      }
      const isImage = uploaded.mime_type.startsWith('image/')
      await messagesAPI.sendMessage(activeConversation.id, {
        content: '',
        message_type: isImage ? 'image' : 'file',
        file_name: uploaded.file_name,
        file_url: uploaded.file_url,
        file_size: uploaded.file_size,
        mime_type: uploaded.mime_type,
      })
      const { data: msgData } = await messagesAPI.getMessages(activeConversation.id)
      setMessages((msgData.messages || []).map((m: any) => mapMessage(m, user!.id)))
      await loadConversations()
      await queryClient.invalidateQueries({ queryKey: ['conversations'] })
      toast.success(isImage ? 'Image sent' : 'File sent')
    } catch {
      toast.error('Failed to send attachment')
    } finally {
      setUploadingAttachment(false)
    }
  }

  const handleAttach = async (file: File | undefined) => {
    if (!file || !activeConversation) return
    await sendAttachmentMessage(file)
  }

  const handleVoiceClick = () => {
    // TODO: Voice message upload endpoint not available yet
    toast.message('Voice messages', {
      description: 'UI is ready. Backend voice upload endpoint is not connected yet.',
    })
  }

  const ConversationList = (
    <div className="flex flex-col h-full min-h-0 bg-card">
      <div className="p-4 border-b border-border shrink-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Messages</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {conversations.length} conversation{conversations.length === 1 ? '' : 's'}
            </p>
          </div>
          <Badge variant="secondary" className="rounded-full hidden sm:inline-flex">
            Inbox
          </Badge>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10 rounded-[14px]"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {loading ? (
          <div className="p-6 flex items-center justify-center gap-2 text-muted-foreground text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading conversations...
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <div className="w-14 h-14 rounded-[16px] bg-muted border border-border flex items-center justify-center mb-3">
              <MessageSquare className="w-7 h-7 text-muted-foreground" />
            </div>
            <p className="text-sm font-semibold tracking-tight">No conversations yet</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-[220px]">
              Connect with people from Network to start messaging
            </p>
            <Button className="mt-4 rounded-[12px]" size="sm" asChild>
              <Link href="/network">Browse network</Link>
            </Button>
          </div>
        ) : filteredConversations.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No matching conversations</p>
        ) : (
          filteredConversations.map((conv) => {
            const active = conversationIdFromUrl === conv.id
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => openConversation(conv)}
                className={cn(
                  'w-full p-3.5 flex items-start gap-3 transition-all border-b border-border/60 text-left',
                  active ? 'bg-primary/5 border-l-2 border-l-primary' : 'hover:bg-muted/50 border-l-2 border-l-transparent',
                )}
              >
                <div className="relative shrink-0">
                  <Avatar className="w-11 h-11 ring-2 ring-border">
                    <AvatarImage src={getMediaUrl(conv.user.avatar)} />
                    <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                      {getInitials(conv.user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <ConversationOnlineDot peerId={conv.peerId} fallbackOnline={conv.user.online} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span
                      className={cn(
                        'truncate text-sm',
                        conv.unread > 0 ? 'font-semibold text-foreground' : 'font-medium text-foreground',
                      )}
                    >
                      {conv.user.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground shrink-0">{conv.time}</span>
                  </div>
                  <ConversationPresence
                    peerId={conv.peerId}
                    fallbackOnline={conv.user.online}
                    fallbackLastSeenAt={conv.user.lastSeenAt}
                  />
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {getLastMessagePreview(conv.lastMessage)}
                  </p>
                </div>
                {conv.unread > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shrink-0">
                    {conv.unread > 9 ? '9+' : conv.unread}
                  </span>
                )}
              </button>
            )
          })
        )}
      </div>
    </div>
  )

  const ChatPanel = !conversationIdFromUrl ? (
    <div className="hidden lg:flex flex-1 flex-col items-center justify-center bg-muted/20 text-center p-8">
      <div className="w-16 h-16 rounded-[20px] bg-card border border-border shadow-card flex items-center justify-center mb-4">
        <MessageSquare className="w-8 h-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold tracking-tight">Select a conversation</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-sm">
        Choose someone from the list to start chatting with modern bubbles, files, and AI reply ideas.
      </p>
    </div>
  ) : !activeConversation ? (
    <div className="flex-1 flex items-center justify-center bg-card">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading conversation...
      </div>
    </div>
  ) : (
    <motion.div
      className="flex-1 flex flex-col min-w-0 min-h-0 bg-card overflow-hidden"
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Chat Header */}
      <div className="px-3 sm:px-4 py-3 border-b border-border flex items-center justify-between gap-2 shrink-0 bg-card/95 backdrop-blur-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden shrink-0"
            onClick={closeConversation}
            aria-label="Back to conversations"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="relative shrink-0">
            <Avatar className="w-10 h-10 ring-2 ring-border">
              <AvatarImage src={getMediaUrl(activeConversation.user.avatar)} />
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                {getInitials(activeConversation.user.name)}
              </AvatarFallback>
            </Avatar>
            <ConversationOnlineDot
              peerId={activeConversation.peerId}
              fallbackOnline={activeConversation.user.online}
              className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-card"
            />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold tracking-tight text-foreground truncate text-sm sm:text-base">
              {activeConversation.user.name}
            </h3>
            <ConversationPresence
              peerId={activeConversation.peerId}
              fallbackOnline={activeConversation.user.online}
              fallbackLastSeenAt={activeConversation.user.lastSeenAt}
            />
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button variant="ghost" size="icon-sm" className="hidden sm:inline-flex" onClick={closeConversation}>
            <X className="w-4 h-4 text-muted-foreground" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm">
                <MoreVertical className="w-4 h-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {activeConversation.peerId && (
                <DropdownMenuItem asChild>
                  <Link href={`/users/${activeConversation.peerId}`}>
                    <User className="w-4 h-4 mr-2" />
                    View Profile
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => void handleDeleteChat()}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Chat
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-3 bg-gradient-to-b from-muted/30 to-background">
        {messagesLoading ? (
          <div className="flex items-center justify-center h-full gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="w-12 h-12 rounded-[14px] bg-card border border-border shadow-xs flex items-center justify-center mb-3">
              <Sparkles className="w-5 h-5 text-violet-600" />
            </div>
            <p className="text-sm font-semibold tracking-tight">Start the conversation</p>
            <p className="text-xs text-muted-foreground mt-1">
              Pick an AI suggestion below or type your own message
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((message, index) => {
              const mine = message.sender === 'me'
              return (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.2) }}
                  className={cn('flex group', mine ? 'justify-end' : 'justify-start')}
                >
                  <div className={cn('max-w-[85%] sm:max-w-[70%]', mine && 'items-end')}>
                    <div
                      className={cn(
                        'px-3.5 py-2.5 shadow-xs',
                        mine
                          ? 'bg-primary text-primary-foreground rounded-[18px] rounded-br-md'
                          : 'bg-card border border-border text-foreground rounded-[18px] rounded-bl-md',
                      )}
                    >
                      {message.messageType === 'image' || message.messageType === 'file' ? (
                        message.fileUrl ? (
                          <MessageAttachment
                            fileUrl={message.fileUrl}
                            fileName={message.fileName}
                            messageType={message.messageType}
                            mimeType={message.mimeType}
                            fileSize={message.fileSize}
                          />
                        ) : (
                          <p className="text-sm whitespace-pre-wrap leading-relaxed">
                            <LinkifiedText text={message.content} />
                          </p>
                        )
                      ) : (
                        <p className="text-sm whitespace-pre-line leading-relaxed">
                          <LinkifiedText text={message.content} />
                        </p>
                      )}
                      {(messageReactions[message.id] || []).length > 0 && (
                        <p className={cn('text-xs mt-1.5', mine ? 'opacity-90' : 'opacity-80')}>
                          {messageReactions[message.id].join(' ')}
                        </p>
                      )}
                    </div>
                    <div
                      className={cn(
                        'flex items-center gap-1.5 mt-1 px-1',
                        mine ? 'justify-end' : 'justify-start',
                      )}
                    >
                      <span className="text-[10px] text-muted-foreground">{message.time}</span>
                      {mine &&
                        (message.read ? (
                          <CheckCheck className="w-3 h-3 text-primary" />
                        ) : (
                          <Check className="w-3 h-3 text-muted-foreground" />
                        ))}
                      <div
                        className={cn(
                          'flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => void addReactionToMessage(message.id, '👍')}
                          className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
                          aria-label="Thumbs up"
                        >
                          <ThumbsUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void addReactionToMessage(message.id, '❤️')}
                          className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground text-xs"
                          aria-label="Love"
                        >
                          ❤️
                        </button>
                        <button
                          type="button"
                          onClick={() => void addReactionToMessage(message.id, '🔥')}
                          className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
                          aria-label="Fire"
                        >
                          <Flame className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        )}

        {isTyping && typingUser && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-start"
          >
            <div className="rounded-[18px] rounded-bl-md border border-border bg-card px-4 py-2.5 shadow-xs">
              <TypingIndicator userName={typingUser} />
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <div className="p-3 sm:p-4 border-t border-border space-y-2.5 shrink-0 bg-card">
        {/* AI reply suggestions */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-violet-700">
            <Sparkles className="w-3.5 h-3.5" />
            AI reply ideas
            {aiLoading && <Loader2 className="w-3 h-3 animate-spin" />}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {aiSuggestions.map((suggestion) => (
              <Button
                key={suggestion}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMessageInput(suggestion)}
                onDoubleClick={() => void sendMessage(suggestion)}
                className="h-7 text-[11px] rounded-full border-violet-100 bg-violet-50/70 hover:bg-violet-50 text-violet-900"
              >
                {suggestion}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-end gap-2 rounded-[18px] border border-border bg-muted/40 p-2 focus-within:border-primary/30 focus-within:ring-[3px] focus-within:ring-primary/15 transition-shadow">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.docx,.pptx,.xlsx,.txt,.png,.jpg,.jpeg,.gif,.zip,image/*"
            onChange={(e) => {
              void handleAttach(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-muted-foreground"
            disabled={uploadingAttachment}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach file"
          >
            {uploadingAttachment ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Paperclip className="w-4 h-4" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-muted-foreground"
            onClick={handleVoiceClick}
            aria-label="Voice message"
          >
            <Mic className="w-4 h-4" />
          </Button>
          <Textarea
            placeholder="Type a message..."
            value={messageInput}
            onChange={(e) => {
              setMessageInput(e.target.value)
              setIsTyping(true)
              // Local typing hint only; peer typing arrives via socket when available
              setTypingUser(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void sendMessage()
              }
            }}
            className="resize-none min-h-[40px] max-h-[120px] border-0 bg-transparent shadow-none focus-visible:ring-0 px-1 py-2"
          />
          <Button
            onClick={() => void sendMessage()}
            disabled={!messageInput.trim()}
            size="icon-sm"
            className="shrink-0 rounded-full"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </motion.div>
  )

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto h-[calc(100vh-7.5rem)] lg:h-[calc(100vh-6.5rem)]">
        <div className="h-full rounded-[24px] border border-border bg-card shadow-card overflow-hidden flex">
          {/* Desktop: always show list. Mobile: list when no conversation */}
          <div
            className={cn(
              'w-full lg:w-[340px] xl:w-[380px] border-r border-border shrink-0',
              conversationIdFromUrl ? 'hidden lg:flex flex-col' : 'flex flex-col',
            )}
          >
            {ConversationList}
          </div>

          {/* Desktop: always show chat pane. Mobile: only when conversation open */}
          <div
            className={cn(
              'flex-1 min-w-0 min-h-0',
              conversationIdFromUrl ? 'flex flex-col' : 'hidden lg:flex flex-col',
            )}
          >
            {ChatPanel}
          </div>
        </div>
      </div>
    </AppShell>
  )
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex h-[60vh] items-center justify-center text-muted-foreground text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading messages…
          </div>
        </AppShell>
      }
    >
      <MessagesPageContent />
    </Suspense>
  )
}
