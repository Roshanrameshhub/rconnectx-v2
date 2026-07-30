'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Calendar, Loader2, Search } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuthStore } from '@/lib/store'
import { getInitials } from '@/lib/utils/format'
import { meetingsAPI, usersAPI } from '@/services/api'
import type { ApiMeeting, ApiUser } from '@/lib/types/api'
import { getPeerName } from '@/lib/sessions/helpers'

const SESSION_TYPES = [
  'Mentorship Session',
  'Product Review',
  'Introductory Call',
  'Technical Discussion',
  'Career Guidance',
  'Investor Meeting',
  'Other',
] as const

type ScheduleSessionDialogProps = {
  open: boolean
  onClose: () => void
  prefillUser: ApiUser | null
}

export function ScheduleSessionDialog({
  open,
  onClose,
  prefillUser,
}: ScheduleSessionDialogProps) {
  const queryClient = useQueryClient()
  const authUser = useAuthStore((s) => s.user)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [type, setType] = useState<string>(SESSION_TYPES[0])
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [duration, setDuration] = useState('60')
  const [participant, setParticipant] = useState<ApiUser | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<ApiUser[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle('')
    setDesc('')
    setType(SESSION_TYPES[0])
    setDate('')
    setTime('')
    setDuration('60')
    setParticipant(prefillUser)
    setSearchQuery(prefillUser?.name ?? '')
    setSearchResults([])
  }, [open, prefillUser])

  useEffect(() => {
    if (!open || prefillUser) return
    if (searchQuery.trim().length < 2) {
      setSearchResults([])
      return
    }
    const timeout = setTimeout(() => {
      setSearching(true)
      usersAPI
        .search(searchQuery.trim())
        .then(({ data }) => setSearchResults((data.users ?? []) as ApiUser[]))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false))
    }, 300)
    return () => clearTimeout(timeout)
  }, [searchQuery, open, prefillUser])

  const create = useMutation({
    mutationFn: async () => {
      const selected = participant ?? prefillUser
      if (!selected) throw new Error('Select a participant')
      const scheduledAt = new Date(`${date}T${time}`)
      const { data } = await meetingsAPI.create({
        invitee_id: selected.id,
        title: title.trim(),
        description: desc.trim() || undefined,
        scheduled_at: scheduledAt.toISOString(),
        meeting_type: type,
        duration_minutes: Number(duration),
        user_time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      return data.meeting as ApiMeeting
    },
    onSuccess: (meeting) => {
      toast.success(`Session scheduled with ${getPeerName(meeting, authUser?.id ?? '')}`)
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
      onClose()
    },
    onError: () => toast.error('Failed to schedule session. Please try again.'),
  })

  const selectedParticipant = participant ?? prefillUser

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedParticipant || !title.trim() || !date || !time) {
      toast.error('Please fill all required fields and select a participant.')
      return
    }
    create.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Schedule a session</DialogTitle>
          <DialogDescription>
            Book a mentorship or collaboration call. A Google Meet link is created when accepted.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!prefillUser && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Participant *</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by name or email…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              {searching && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" /> Searching…
                </p>
              )}
              {searchResults.length > 0 && (
                <div className="max-h-32 divide-y divide-border/50 overflow-y-auto rounded-xl border border-border/60">
                  {searchResults
                    .filter((u) => u.id !== authUser?.id)
                    .map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => {
                          setParticipant(user)
                          setSearchQuery(user.name)
                          setSearchResults([])
                        }}
                        className={`flex w-full items-center gap-2 p-2.5 text-left transition-colors hover:bg-secondary/60 ${
                          participant?.id === user.id ? 'bg-primary/8' : ''
                        }`}
                      >
                        <Avatar className="size-7">
                          <AvatarImage src={user.avatar ?? undefined} />
                          <AvatarFallback className="text-[10px]">
                            {getInitials(user.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{user.name}</p>
                          <p className="text-xs capitalize text-muted-foreground">{user.role}</p>
                        </div>
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}

          {selectedParticipant && (
            <div className="flex items-center gap-3 rounded-xl border border-primary/15 bg-primary/[0.04] p-3">
              <Avatar className="size-10">
                <AvatarImage src={selectedParticipant.avatar ?? undefined} />
                <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                  {getInitials(selectedParticipant.name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-semibold">{selectedParticipant.name}</p>
                <p className="text-xs capitalize text-muted-foreground">
                  {selectedParticipant.role}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Session title *</label>
            <Input
              placeholder="e.g. Weekly mentorship sync"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Session type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
            >
              {SESSION_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Date *</label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Time *</label>
              <Input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Duration</label>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="30">30 minutes</option>
              <option value="45">45 minutes</option>
              <option value="60">60 minutes</option>
              <option value="90">90 minutes</option>
              <option value="120">120 minutes</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Description (optional)
            </label>
            <Textarea
              placeholder="What would you like to discuss?"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="h-20 resize-none"
            />
          </div>

          <DialogFooter className="pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending} className="gap-1.5">
              {create.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Scheduling…
                </>
              ) : (
                <>
                  <Calendar className="size-4" /> Confirm session
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
