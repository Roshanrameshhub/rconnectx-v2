import { api } from '@/services/api'

/** Existing backend: POST /api/ai/homework-help */
export type HomeworkHelpPayload = {
  question: string
  subject?: string
  grade?: string
}

export type HomeworkHelpResponse = {
  success: boolean
  answer?: string
  error?: string
  subject?: string | null
  grade?: string | null
}

export async function askHomeworkHelp(
  payload: HomeworkHelpPayload,
): Promise<HomeworkHelpResponse> {
  const { data } = await api.post<HomeworkHelpResponse>('/ai/homework-help', payload)
  return data
}

export type AiAssistantId = 'student' | 'founder' | 'developer' | 'career'

export type AiAssistant = {
  id: AiAssistantId
  label: string
  description: string
  subject: string
  prompts: string[]
  /** Prefix so the existing homework-help model gets role context */
  promptPrefix: string
}

export const AI_ASSISTANTS: AiAssistant[] = [
  {
    id: 'student',
    label: 'Student AI',
    description: 'Homework, concepts, and study plans',
    subject: 'Education',
    promptPrefix: '[Student tutor mode] Explain clearly with steps and examples.\n\n',
    prompts: [
      'Explain this concept like I’m new to it…',
      'Help me solve this step by step…',
      'Quiz me on this topic…',
    ],
  },
  {
    id: 'founder',
    label: 'Founder AI',
    description: 'Pitch, GTM, and startup strategy',
    subject: 'Entrepreneurship',
    promptPrefix: '[Founder advisor mode] Be practical, concise, and startup-focused.\n\n',
    prompts: [
      'Help me refine my one-liner pitch…',
      'What should my MVP include for…',
      'Draft a cold outreach message for…',
    ],
  },
  {
    id: 'developer',
    label: 'Developer AI',
    description: 'Code, debugging, and architecture',
    subject: 'Software Engineering',
    promptPrefix: '[Developer mentor mode] Prefer clear code reasoning and tradeoffs.\n\n',
    prompts: [
      'Review this approach for…',
      'How do I debug…',
      'Explain this design pattern…',
    ],
  },
  {
    id: 'career',
    label: 'Career AI',
    description: 'Resumes, interviews, and growth',
    subject: 'Career Development',
    promptPrefix: '[Career coach mode] Be encouraging and actionable.\n\n',
    prompts: [
      'Improve this resume bullet…',
      'Prepare me for an interview about…',
      'How should I position myself for…',
    ],
  },
]

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  assistantId: AiAssistantId
  createdAt: string
}

export type ChatSession = {
  id: string
  title: string
  assistantId: AiAssistantId
  messages: ChatMessage[]
  updatedAt: string
}

const STORAGE_KEY = 'rconnectx-ai-hub-sessions'

export function loadChatSessions(): ChatSession[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as ChatSession[]) : []
  } catch {
    return []
  }
}

export function saveChatSessions(sessions: ChatSession[]) {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)))
}

/**
 * TODO: Document / RAG upload endpoint does not exist yet.
 * UI only — do not invent temporary backend logic.
 */
export async function uploadRagDocument(_file: File): Promise<never> {
  void _file
  throw new Error('AI_RAG_UNAVAILABLE')
}
