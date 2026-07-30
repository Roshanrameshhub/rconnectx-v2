'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  History,
  Loader2,
  Plus,
  Save,
  User,
  Video,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { ScheduleSessionDialog } from '@/components/sessions/schedule-session-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import {
  formatScheduled,
  getPeer,
  getPeerName,
  isValidMeetLink,
  statusLabel,
  statusVariant,
  ACTIVE_STATUSES,
  HISTORY_STATUSES,
} from '@/lib/sessions/helpers'
import { useAuthStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import { getInitials } from '@/lib/utils/format'
import { meetingsAPI, usersAPI } from '@/services/api'
import type { ApiMeeting, ApiUser } from '@/lib/types/api'

type TabId = 'upcoming' | 'requests' | 'history'

export default function SessionsPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex min-h-[50vh] items-center justify-center">
            <Loader2 className="size-8 animate-spin text-primary" />
          </div>
        </AppShell>
      }
    >
      <SessionsPageContent />
    </Suspense>
  )
}

function SessionsPageContent() {
  useProtectedRoute()
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const authUser = useAuthStore((s) => s.user)
  const userId = authUser?.id ?? ''

  const [tab, setTab] = useState<TabId>('upcoming')
  const [modalOpen, setModalOpen] = useState(false)
  const [prefillUser, setPrefillUser] = useState<ApiUser | null>(null)
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [notesSaving, setNotesSaving] = useState(false)
  const [rescheduleId, setRescheduleId] = useState<string | null>(null)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [rescheduleTime, setRescheduleTime] = useState('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { data: allMeetings = [], isLoading: loadingMeetings } = useQuery({
    queryKey: ['meetings'],
    queryFn: async () => {
      const { data } = await meetingsAPI.list()
      return (data.meetings ?? []) as ApiMeeting[]
    },
    enabled: !!userId,
  })

  const now = new Date()
  const upcoming = allMeetings
    .filter(
      (m) =>
        new Date(m.scheduled_at) >= now &&
        ACTIVE_STATUSES.has(m.status) &&
        (m.status !== 'pending' || m.organizer_id === userId),
    )
    .sort(
      (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
    )
  const pendingRequests = allMeetings.filter(
    (m) =>
      new Date(m.scheduled_at) >= now &&
      m.status === 'pending' &&
      m.invitee_id === userId,
  )
  const history = allMeetings
    .filter(
      (m) =>
        HISTORY_STATUSES.has(m.status) ||
        (new Date(m.scheduled_at) < now && ACTIVE_STATUSES.has(m.status)),
    )
    .sort(
      (a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
    )

  const nextUp = upcoming[0] ?? null

  useEffect(() => {
    if (activeMeetingId) {
      const m = allMeetings.find((x) => x.id === activeMeetingId)
      setNotes(m?.notes ?? '')
    }
  }, [activeMeetingId, allMeetings])

  const saveNotes = useCallback(
    async (meetingId: string, text: string) => {
      setNotesSaving(true)
      try {
        await meetingsAPI.updateNotes(meetingId, { notes: text })
        queryClient.invalidateQueries({ queryKey: ['meetings'] })
      } catch {
        toast.error('Could not save notes')
      } finally {
        setNotesSaving(false)
      }
    },
    [queryClient],
  )

  const handleNotesChange = (text: string) => {
    setNotes(text)
    if (!activeMeetingId) return
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => saveNotes(activeMeetingId, text), 500)
  }

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    },
    [],
  )

  const acceptMeeting = useMutation({
    mutationFn: (id: string) => meetingsAPI.accept(id),
    onSuccess: () => {
      toast.success('Session accepted')
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: () => toast.error('Failed to accept session'),
  })

  const declineMeeting = useMutation({
    mutationFn: (id: string) => meetingsAPI.decline(id),
    onSuccess: () => {
      toast.success('Session declined')
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: () => toast.error('Failed to decline session'),
  })

  const cancelMeeting = useMutation({
    mutationFn: (id: string) => meetingsAPI.cancel(id),
    onSuccess: () => {
      toast.success('Session cancelled')
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: () => toast.error('Failed to cancel session'),
  })

  const rescheduleMeeting = useMutation({
    mutationFn: ({
      id,
      scheduledAt,
      duration,
    }: {
      id: string
      scheduledAt: string
      duration: number
    }) =>
      meetingsAPI.reschedule(id, {
        scheduled_at: scheduledAt,
        duration_minutes: duration,
        user_time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    onSuccess: () => {
      toast.success('Session rescheduled')
      setRescheduleId(null)
      setRescheduleDate('')
      setRescheduleTime('')
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: () => toast.error('Failed to reschedule session'),
  })

  useEffect(() => {
    const action = searchParams.get('action')
    const targetId = searchParams.get('targetId')
    if (action === 'schedule' && targetId) {
      usersAPI
        .getProfile(targetId)
        .then(({ data }) => {
          const profile: ApiUser = data.user ?? data
          setPrefillUser(profile)
          setModalOpen(true)
        })
        .catch(() => setModalOpen(true))
      router.replace('/sessions', { scroll: false })
    }
  }, [searchParams, router])

  const handleRescheduleSubmit = (meeting: ApiMeeting) => {
    if (!rescheduleDate || !rescheduleTime) {
      toast.error('Select a new date and time')
      return
    }
    rescheduleMeeting.mutate({
      id: meeting.id,
      scheduledAt: new Date(`${rescheduleDate}T${rescheduleTime}`).toISOString(),
      duration: meeting.duration_minutes ?? 60,
    })
  }

  const openSchedule = () => {
    setPrefillUser(null)
    setModalOpen(true)
  }

  const tabs: { id: TabId; label: string; count: number; icon: typeof Video }[] = [
    { id: 'upcoming', label: 'Upcoming', count: upcoming.length, icon: Video },
    { id: 'requests', label: 'Requests', count: pendingRequests.length, icon: Bell },
    { id: 'history', label: 'History', count: history.length, icon: History },
  ]

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 pb-16">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative overflow-hidden rounded-2xl border border-border/60 bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.1),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(14,165,233,0.07),_transparent_50%)]"
          />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <Video className="size-3.5" />
                Mentorship & collaboration
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Sessions
              </h1>
              <p className="text-sm text-muted-foreground">
                Schedule calls, respond to requests, join Meet links, and keep session notes in one
                place.
              </p>
            </div>
            <Button onClick={openSchedule} className="shrink-0 gap-1.5 self-start sm:self-auto">
              <Plus className="size-4" />
              Schedule session
            </Button>
          </div>

          <div className="relative mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: 'Upcoming', value: upcoming.length },
              { label: 'Requests', value: pendingRequests.length },
              { label: 'Past', value: history.length },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-border/50 bg-white/70 px-3 py-2.5 backdrop-blur-sm"
              >
                <p className="text-lg font-semibold tabular-nums text-foreground sm:text-xl">
                  {loadingMeetings ? '—' : stat.value}
                </p>
                <p className="text-[11px] text-muted-foreground sm:text-xs">{stat.label}</p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Next up highlight */}
        {nextUp && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05 }}
            className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/[0.06] via-white to-sky-500/[0.05] p-4 sm:p-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <PeerAvatar meeting={nextUp} userId={userId} />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-primary">
                    Next up
                  </p>
                  <p className="truncate text-base font-semibold text-foreground">{nextUp.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    with {getPeerName(nextUp, userId)} · {formatScheduled(nextUp.scheduled_at)}
                  </p>
                </div>
              </div>
              <Button
                className="gap-1.5 self-stretch sm:self-auto"
                disabled={!isValidMeetLink(nextUp.meet_link)}
                title={
                  isValidMeetLink(nextUp.meet_link)
                    ? 'Join Google Meet'
                    : 'Meet link not available yet'
                }
                onClick={() => window.open(nextUp.meet_link, '_blank', 'noopener')}
              >
                <ExternalLink className="size-4" />
                Join Meet
              </Button>
            </div>
          </motion.div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Main column */}
          <div className="min-w-0 space-y-4">
            <div
              className="flex gap-1 rounded-xl border border-border/60 bg-secondary/30 p-1"
              role="tablist"
              aria-label="Session views"
            >
              {tabs.map((t) => {
                const Icon = t.icon
                const active = tab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    className={cn(
                      'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                      active
                        ? 'bg-white text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">{t.label}</span>
                    {t.count > 0 && (
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                          active ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground',
                        )}
                      >
                        {t.count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-[var(--shadow-xs)] sm:p-5">
              {loadingMeetings ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
                  ))}
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={tab}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                  >
                    {tab === 'upcoming' && (
                      <UpcomingList
                        meetings={upcoming}
                        userId={userId}
                        rescheduleId={rescheduleId}
                        rescheduleDate={rescheduleDate}
                        rescheduleTime={rescheduleTime}
                        setRescheduleId={setRescheduleId}
                        setRescheduleDate={setRescheduleDate}
                        setRescheduleTime={setRescheduleTime}
                        onRescheduleSubmit={handleRescheduleSubmit}
                        reschedulePending={rescheduleMeeting.isPending}
                        cancelPending={cancelMeeting.isPending}
                        onCancel={(id) => cancelMeeting.mutate(id)}
                        onSelectNotes={(id) => {
                          setActiveMeetingId(id)
                        }}
                        onSchedule={openSchedule}
                      />
                    )}
                    {tab === 'requests' && (
                      <RequestsList
                        meetings={pendingRequests}
                        userId={userId}
                        acceptPending={acceptMeeting.isPending}
                        declinePending={declineMeeting.isPending}
                        onAccept={(id) => acceptMeeting.mutate(id)}
                        onDecline={(id) => declineMeeting.mutate(id)}
                      />
                    )}
                    {tab === 'history' && (
                      <HistoryList
                        meetings={history}
                        userId={userId}
                        activeId={activeMeetingId}
                        onSelect={(id) => setActiveMeetingId(id === activeMeetingId ? null : id)}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              )}
            </div>
          </div>

          {/* Notes sidebar */}
          <aside className="h-fit rounded-2xl border border-border/60 bg-card p-4 shadow-[var(--shadow-xs)] lg:sticky lg:top-24">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-border/50 pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <Edit3 className="size-4 shrink-0 text-amber-500" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">Session notes</h3>
                  {activeMeetingId && (
                    <p className="truncate text-[11px] text-muted-foreground">
                      {allMeetings.find((m) => m.id === activeMeetingId)?.title}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {notesSaving && (
                  <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs"
                  disabled={!activeMeetingId || notesSaving}
                  onClick={() => activeMeetingId && saveNotes(activeMeetingId, notes)}
                >
                  <Save className="size-3.5" />
                  Save
                </Button>
              </div>
            </div>

            {!activeMeetingId ? (
              <div className="flex flex-col items-center py-10 text-center">
                <Edit3 className="mb-2 size-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">Select a session to edit notes</p>
                <p className="mt-1 text-[11px] text-muted-foreground/80">
                  Pick from Upcoming or History
                </p>
              </div>
            ) : (
              <Textarea
                className="min-h-[220px] resize-none"
                placeholder="Write notes for this session…"
                value={notes}
                onChange={(e) => handleNotesChange(e.target.value)}
              />
            )}
          </aside>
        </div>
      </div>

      <ScheduleSessionDialog
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setPrefillUser(null)
        }}
        prefillUser={prefillUser}
      />
    </AppShell>
  )
}

function PeerAvatar({ meeting, userId }: { meeting: ApiMeeting; userId: string }) {
  const peer = getPeer(meeting, userId)
  const name = peer?.name ?? 'Participant'
  return (
    <Avatar className="size-11 shrink-0">
      <AvatarImage src={peer?.avatar ?? undefined} />
      <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
        {peer ? getInitials(name) : <User className="size-4" />}
      </AvatarFallback>
    </Avatar>
  )
}

function UpcomingList({
  meetings,
  userId,
  rescheduleId,
  rescheduleDate,
  rescheduleTime,
  setRescheduleId,
  setRescheduleDate,
  setRescheduleTime,
  onRescheduleSubmit,
  reschedulePending,
  cancelPending,
  onCancel,
  onSelectNotes,
  onSchedule,
}: {
  meetings: ApiMeeting[]
  userId: string
  rescheduleId: string | null
  rescheduleDate: string
  rescheduleTime: string
  setRescheduleId: (id: string | null) => void
  setRescheduleDate: (v: string) => void
  setRescheduleTime: (v: string) => void
  onRescheduleSubmit: (m: ApiMeeting) => void
  reschedulePending: boolean
  cancelPending: boolean
  onCancel: (id: string) => void
  onSelectNotes: (id: string) => void
  onSchedule: () => void
}) {
  if (meetings.length === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title="No upcoming sessions"
        description="Schedule a mentorship or collaboration call to get started."
        action={
          <Button onClick={onSchedule} className="gap-1.5">
            <Plus className="size-4" /> Schedule session
          </Button>
        }
      />
    )
  }

  return (
    <ul className="space-y-3">
      {meetings.map((meeting) => {
        const peerName = getPeerName(meeting, userId)
        const canJoin = isValidMeetLink(meeting.meet_link)
        const isRescheduling = rescheduleId === meeting.id

        return (
          <li
            key={meeting.id}
            className="rounded-xl border border-border/50 bg-secondary/15 p-4 transition-colors hover:border-primary/25"
          >
            <div className="flex items-start gap-3">
              <PeerAvatar meeting={meeting} userId={userId} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-foreground">{meeting.title}</p>
                  <Badge variant={statusVariant(meeting.status)} className="text-[10px]">
                    {statusLabel(meeting.status)}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">with {peerName}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                    <Clock className="size-3.5" />
                    {formatScheduled(meeting.scheduled_at)}
                  </span>
                  <span>
                    {meeting.meeting_type} · {meeting.duration_minutes ?? 60} min
                  </span>
                </div>
              </div>
            </div>

            {isRescheduling && (
              <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-border/40 pt-3">
                <Input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="h-8 min-w-[120px] flex-1 text-xs"
                />
                <Input
                  type="time"
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="h-8 min-w-[100px] flex-1 text-xs"
                />
                <Button
                  size="sm"
                  className="h-8 text-xs"
                  disabled={reschedulePending}
                  onClick={() => onRescheduleSubmit(meeting)}
                >
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs"
                  onClick={() => setRescheduleId(null)}
                >
                  Cancel
                </Button>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/40 pt-3">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground"
                onClick={() => {
                  setRescheduleId(meeting.id)
                  const d = new Date(meeting.scheduled_at)
                  setRescheduleDate(d.toISOString().slice(0, 10))
                  setRescheduleTime(d.toTimeString().slice(0, 5))
                }}
              >
                Reschedule
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                disabled={cancelPending}
                onClick={() => onCancel(meeting.id)}
              >
                Cancel
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground"
                onClick={() => onSelectNotes(meeting.id)}
              >
                Notes
              </Button>
              <Button
                size="sm"
                className="ml-auto h-7 gap-1.5 text-xs"
                disabled={!canJoin}
                title={canJoin ? 'Join Google Meet' : 'Meet link not available yet'}
                onClick={() => window.open(meeting.meet_link, '_blank', 'noopener')}
              >
                <ExternalLink className="size-3.5" />
                Join Meet
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function RequestsList({
  meetings,
  userId,
  acceptPending,
  declinePending,
  onAccept,
  onDecline,
}: {
  meetings: ApiMeeting[]
  userId: string
  acceptPending: boolean
  declinePending: boolean
  onAccept: (id: string) => void
  onDecline: (id: string) => void
}) {
  if (meetings.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="No pending requests"
        description="When someone invites you to a session, it will show up here."
      />
    )
  }

  return (
    <ul className="space-y-3">
      {meetings.map((req) => {
        const senderName = getPeerName(req, userId)
        return (
          <li
            key={req.id}
            className="rounded-xl border border-border/50 bg-amber-50/40 p-4 transition-colors hover:border-amber-200"
          >
            <div className="flex items-start gap-3">
              <PeerAvatar meeting={req} userId={userId} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{req.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">from {senderName}</p>
                <div className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="size-3.5" />
                  {formatScheduled(req.scheduled_at)}
                </div>
                {req.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{req.description}</p>
                )}
              </div>
            </div>
            <div className="mt-3 flex gap-2 border-t border-border/40 pt-3">
              <Button
                variant="outline"
                size="sm"
                className="h-8 flex-1 gap-1 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                disabled={declinePending}
                onClick={() => onDecline(req.id)}
              >
                <XCircle className="size-3.5" />
                Decline
              </Button>
              <Button
                size="sm"
                className="h-8 flex-1 gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                disabled={acceptPending}
                onClick={() => onAccept(req.id)}
              >
                <Check className="size-3.5" />
                Accept
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function HistoryList({
  meetings,
  userId,
  activeId,
  onSelect,
}: {
  meetings: ApiMeeting[]
  userId: string
  activeId: string | null
  onSelect: (id: string) => void
}) {
  if (meetings.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No past sessions yet"
        description="Completed and cancelled sessions will appear here."
      />
    )
  }

  return (
    <ul className="space-y-1">
      {meetings.map((session) => {
        const peerName = getPeerName(session, userId)
        const isActive = activeId === session.id
        return (
          <li key={session.id}>
            <button
              type="button"
              onClick={() => onSelect(session.id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors',
                isActive
                  ? 'bg-primary/8 ring-1 ring-primary/20'
                  : 'hover:bg-secondary/50',
              )}
            >
              <div
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full',
                  isActive
                    ? 'bg-primary/15 text-primary'
                    : 'bg-secondary text-muted-foreground',
                )}
              >
                <CheckCircle2 className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    'truncate text-sm font-medium',
                    isActive ? 'text-primary' : 'text-foreground',
                  )}
                >
                  {session.title}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  with {peerName} · {formatScheduled(session.scheduled_at)}
                </p>
              </div>
              <Badge variant={statusVariant(session.status)} className="shrink-0 text-[10px]">
                {statusLabel(session.status)}
              </Badge>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
