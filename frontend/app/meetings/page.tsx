'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { CardSkeleton } from '@/components/ui/loading-skeleton'
import { useProtectedRoute } from '@/lib/hooks/use-protected-route'
import { useAuthHydrated } from '@/lib/hooks/use-auth-hydrated'
import { api } from '@/services/api'
import { getApiBaseUrl } from '@/lib/config/api'
import type { ApiMeeting } from '@/lib/types/api'

function meetingLink(m: ApiMeeting): string {
  return m.meet_link || (m as ApiMeeting & { meeting_link?: string }).meeting_link || ''
}

function meetingStart(m: ApiMeeting): string {
  return m.scheduled_at || (m as ApiMeeting & { start_time?: string }).start_time || ''
}

export default function MeetingsPage() {
  useProtectedRoute()
  const hydrated = useAuthHydrated()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')

  const meetingsQuery = useQuery({
    queryKey: ['meetings', 'instant'],
    queryFn: async () => {
      const { data } = await api.get('/meetings')
      return (data.meetings ?? []) as ApiMeeting[]
    },
    enabled: hydrated,
  })

  const createMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/meetings/create', {
        title: title.trim(),
        description: description.trim() || 'No description',
      })
      return data
    },
    onSuccess: () => {
      toast.success('Meeting created')
      setTitle('')
      setDescription('')
      void queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: () => toast.error('Could not create meeting'),
  })

  const meetings = meetingsQuery.data ?? []

  return (
    <AppShell title="Live Meetings">
      <div className="mx-auto max-w-7xl space-y-8 p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Live Meetings</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Create instant Jitsi rooms or schedule sessions with connections.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/sessions">Scheduled Sessions</Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="glass-card p-6">
            <h2 className="text-xl font-semibold mb-4">Create Meeting</h2>
            <Input
              placeholder="Meeting title"
              className="mb-3"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Textarea
              placeholder="Description (optional)"
              className="mb-3 min-h-[80px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Button
              className="w-full glow-primary"
              disabled={!title.trim() || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Creating...' : 'Create Meeting'}
            </Button>
          </div>

          <div className="glass-card p-6">
            <h2 className="text-xl font-semibold mb-4">Join Meeting</h2>
            <Input placeholder="Enter meeting link code" id="meetingLinkInput" className="mb-3" />
            <Button
              className="w-full"
              variant="secondary"
              onClick={() => {
                const input = document.getElementById('meetingLinkInput') as HTMLInputElement
                if (input?.value) window.open(`/meeting?link=${input.value}`, '_blank')
                else toast.error('Enter a meeting link code')
              }}
            >
              Join Meeting
            </Button>
          </div>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-xl font-semibold mb-4">Your Meetings ({meetings.length})</h2>
          {meetingsQuery.isLoading && <CardSkeleton count={2} />}
          {!meetingsQuery.isLoading && meetings.length === 0 && (
            <p className="text-sm text-muted-foreground">No meetings yet. Create one above.</p>
          )}
          <div className="space-y-3">
            {meetings.map((meeting) => {
              const link = meetingLink(meeting)
              const start = meetingStart(meeting)
              return (
                <div
                  key={meeting.id}
                  className="rounded-xl border border-border/40 p-4 hover:border-primary/30 transition-colors"
                >
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <h3 className="font-semibold text-lg">{meeting.title}</h3>
                      <p className="text-sm text-muted-foreground">{meeting.description}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary">
                          {meeting.status || 'scheduled'}
                        </span>
                        {start && (
                          <span className="text-xs text-muted-foreground">
                            {new Date(start).toLocaleString()}
                          </span>
                        )}
                        {meeting.meeting_provider && (
                          <span className="text-xs text-muted-foreground capitalize">
                            {meeting.meeting_provider}
                          </span>
                        )}
                      </div>
                    </div>
                    {link && (
                      <Button
                        size="sm"
                        onClick={() => window.open(link.startsWith('http') ? link : `${getApiBaseUrl()}/meeting?link=${link}`, '_blank')}
                      >
                        Join
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </AppShell>
  )
}
