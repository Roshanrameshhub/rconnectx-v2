import type { ApiMeeting, ApiUser } from '@/lib/types/api'

export const ACTIVE_STATUSES = new Set(['pending', 'confirmed', 'accepted', 'rescheduled'])
export const HISTORY_STATUSES = new Set(['completed', 'cancelled'])

export function isValidMeetLink(url: string | null | undefined): boolean {
  return (
    !!url &&
    url.startsWith('https://meet.google.com/') &&
    !url.includes('/tmp-')
  )
}

export function formatScheduled(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    accepted: 'Confirmed',
    rescheduled: 'Rescheduled',
    completed: 'Completed',
    cancelled: 'Cancelled',
  }
  return map[status] ?? status
}

export function getPeer(meeting: ApiMeeting, userId: string): ApiUser | undefined {
  if (meeting.organizer_id === userId) return meeting.invitee
  return meeting.organizer
}

export function getPeerName(meeting: ApiMeeting, userId: string): string {
  return getPeer(meeting, userId)?.name ?? 'Participant'
}

export function statusVariant(
  status: string,
): 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline' | 'accent' {
  switch (status) {
    case 'confirmed':
    case 'accepted':
      return 'success'
    case 'pending':
      return 'warning'
    case 'rescheduled':
      return 'accent'
    case 'cancelled':
      return 'destructive'
    case 'completed':
      return 'secondary'
    default:
      return 'outline'
  }
}
