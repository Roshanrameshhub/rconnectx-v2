'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  schoolAPI,
  type AcademicYear,
  type AuditLogEntry,
  type ClassroomSummary,
  type InstitutionAnalytics,
  type SchoolNotification,
  type SchoolSummary,
  type Subject,
  type TeacherAnalytics,
  type TeacherMembership,
} from '@/lib/school/api'

function StatCard({ label, value, loading }: { label: string; value: number | string; loading?: boolean }) {
  return (
    <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{label}</p>
      {loading ? <Skeleton className="h-8 w-16" /> : <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>}
    </div>
  )
}

export function NotificationBell({ token }: { token: string }) {
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<SchoolNotification[]>([])
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    const res = await schoolAPI.getUnreadCount(token)
    if (res.ok) setCount(res.data.unread_count)
  }, [token])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await schoolAPI.getNotifications(token)
      if (res.ok) setItems(res.data.notifications || [])
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void refresh()
    const t = setInterval(() => void refresh(), 60000)
    return () => clearInterval(t)
  }, [refresh])

  const openPanel = async () => {
    setOpen(true)
    await load()
  }

  const markAll = async () => {
    const res = await schoolAPI.markAllNotificationsRead(token)
    if (res.ok) {
      toast.success('All notifications marked read')
      setCount(0)
      await load()
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => void openPanel()}
        className="relative px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm font-medium"
      >
        Notifications
        {count > 0 && (
          <Badge className="absolute -top-1 -right-1 h-5 min-w-5 px-1 flex items-center justify-center text-xs">
            {count > 99 ? '99+' : count}
          </Badge>
        )}
      </button>
    )
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900 dark:text-white">Notifications</h3>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => void markAll()}>
            Mark all read
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </div>
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-500">No notifications yet.</p>
      ) : (
        <ul className="space-y-2 max-h-64 overflow-y-auto">
          {items.map((n) => (
            <li
              key={n.id}
              className={`p-3 rounded-lg text-sm ${n.is_read ? 'bg-gray-50 dark:bg-gray-900' : 'bg-blue-50 dark:bg-blue-950/30'}`}
            >
              <p className="font-medium text-gray-900 dark:text-white">{n.title}</p>
              <p className="text-gray-600 dark:text-gray-400">{n.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function InstitutionAnalyticsPanel({ token, school }: { token: string; school: SchoolSummary }) {
  const [stats, setStats] = useState<InstitutionAnalytics | null>(null)
  const [activities, setActivities] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      const [aRes, tRes] = await Promise.all([
        schoolAPI.getInstitutionAnalytics(token, school.id),
        schoolAPI.getActivityTimeline(token, school.id),
      ])
      if (!cancelled) {
        if (aRes.ok) setStats(aRes.data)
        if (tRes.ok) setActivities(tRes.data.activities || [])
        setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token, school.id])

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-gray-900 dark:text-white">Institution Dashboard</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Teachers" value={stats?.total_teachers ?? 0} loading={loading} />
        <StatCard label="Pending Requests" value={stats?.pending_requests ?? 0} loading={loading} />
        <StatCard label="Students" value={stats?.total_students ?? 0} loading={loading} />
        <StatCard label="Classrooms" value={stats?.total_classrooms ?? 0} loading={loading} />
        <StatCard label="Attendance Today" value={stats?.attendance_today ?? 0} loading={loading} />
        <StatCard label="Homework Today" value={stats?.homework_created_today ?? 0} loading={loading} />
        <StatCard label="Pending Assignments" value={stats?.assignments_pending ?? 0} loading={loading} />
      </div>
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <h4 className="text-sm font-semibold mb-3 text-gray-900 dark:text-white">Activity Timeline</h4>
        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : activities.length === 0 ? (
          <p className="text-sm text-gray-500">No recent activity.</p>
        ) : (
          <ul className="space-y-2">
            {activities.map((a) => (
              <li key={a.id} className="text-sm flex gap-3">
                <span className="text-gray-400 shrink-0">
                  {a.created_at ? new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                </span>
                <span className="text-gray-700 dark:text-gray-300">{a.label || a.action}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export function AuditLogPanel({ token, schoolId }: { token: string; schoolId: string }) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await schoolAPI.getAuditLogs(token, schoolId, page)
    if (res.ok) {
      setLogs(res.data.audit_logs || [])
      setTotal(res.data.total || 0)
    }
    setLoading(false)
  }, [token, schoolId, page])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
      <h3 className="font-semibold mb-3 text-gray-900 dark:text-white">Audit Log</h3>
      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : logs.length === 0 ? (
        <p className="text-sm text-gray-500">No audit entries.</p>
      ) : (
        <ul className="space-y-2 text-sm max-h-80 overflow-y-auto">
          {logs.map((log) => (
            <li key={log.id} className="border-b border-gray-100 dark:border-gray-700 pb-2">
              <span className="font-medium text-gray-900 dark:text-white">{log.action}</span>
              <span className="text-gray-500"> · {log.entity}</span>
              {log.created_at && (
                <span className="block text-xs text-gray-400">{new Date(log.created_at).toLocaleString()}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-between mt-3">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          Previous
        </Button>
        <span className="text-xs text-gray-500 self-center">Page {page}</span>
        <Button size="sm" variant="outline" disabled={page * 25 >= total} onClick={() => setPage((p) => p + 1)}>
          Next
        </Button>
      </div>
    </div>
  )
}

export function AcademicYearSelector({
  token,
  schoolId,
  value,
  onChange,
}: {
  token: string
  schoolId: string
  value: string
  onChange: (id: string) => void
}) {
  const [years, setYears] = useState<AcademicYear[]>([])

  useEffect(() => {
    void schoolAPI.listAcademicYears(token, schoolId).then((res) => {
      if (res.ok) setYears(res.data.academic_years || [])
    })
  }, [token, schoolId])

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 text-sm"
    >
      <option value="">Academic year</option>
      {years.map((y) => (
        <option key={y.id} value={y.id}>
          {y.name}
          {y.is_current ? ' (current)' : ''}
        </option>
      ))}
    </select>
  )
}

export function SubjectSelector({
  token,
  schoolId,
  value,
  onChange,
}: {
  token: string
  schoolId: string
  value: string
  onChange: (id: string) => void
}) {
  const [subjects, setSubjects] = useState<Subject[]>([])

  useEffect(() => {
    void schoolAPI.listSubjects(token, schoolId).then((res) => {
      if (res.ok) setSubjects(res.data.subjects || [])
    })
  }, [token, schoolId])

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 text-sm"
    >
      <option value="">Subject (optional)</option>
      {subjects.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name} ({s.code})
        </option>
      ))}
    </select>
  )
}

export function ClassroomActionsPanel({
  token,
  classroom,
  teachers,
  onDone,
}: {
  token: string
  classroom: ClassroomSummary
  teachers: TeacherMembership[]
  onDone: () => void
}) {
  const [transferTo, setTransferTo] = useState('')
  const [busy, setBusy] = useState(false)

  const runTransfer = async () => {
    if (!transferTo) {
      toast.error('Select a teacher')
      return
    }
    setBusy(true)
    const res = await schoolAPI.transferClassroom(token, classroom.id, transferTo)
    setBusy(false)
    if (res.ok) {
      toast.success('Classroom transferred')
      onDone()
    } else {
      toast.error((res.data as { detail?: string }).detail || 'Transfer failed')
    }
  }

  const runArchive = async () => {
    setBusy(true)
    const res = await schoolAPI.archiveClassroom(token, classroom.id)
    setBusy(false)
    if (res.ok) {
      toast.success('Classroom archived')
      onDone()
    } else {
      toast.error((res.data as { detail?: string }).detail || 'Archive failed')
    }
  }

  const runRestore = async () => {
    setBusy(true)
    const res = await schoolAPI.restoreClassroom(token, classroom.id)
    setBusy(false)
    if (res.ok) {
      toast.success('Classroom restored')
      onDone()
    } else {
      toast.error((res.data as { detail?: string }).detail || 'Restore failed')
    }
  }

  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {classroom.status === 'ARCHIVED' ? (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void runRestore()}>
          Restore
        </Button>
      ) : (
        <>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" disabled={busy}>
                Archive
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Archive classroom?</AlertDialogTitle>
                <AlertDialogDescription>
                  Students can still view old homework, but no new students or homework can be added.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => void runArchive()}>Archive</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <select
            value={transferTo}
            onChange={(e) => setTransferTo(e.target.value)}
            className="px-2 py-1 text-sm rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700"
          >
            <option value="">Transfer to…</option>
            {teachers
              .filter((t) => t.user_id !== classroom.teacher_id)
              .map((t) => (
                <option key={t.user_id} value={t.user_id}>
                  {t.user?.name || t.user_id}
                </option>
              ))}
          </select>
          <Button size="sm" disabled={busy || !transferTo} onClick={() => void runTransfer()}>
            Transfer
          </Button>
        </>
      )}
      {classroom.status === 'ARCHIVED' && (
        <Badge variant="secondary">Archived</Badge>
      )}
    </div>
  )
}

export function TeacherAnalyticsPanel({ token }: { token: string }) {
  const [stats, setStats] = useState<TeacherAnalytics | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void schoolAPI.getTeacherAnalytics(token).then((res) => {
      if (res.ok) setStats(res.data)
      setLoading(false)
    })
  }, [token])

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
      <StatCard label="My Classrooms" value={stats?.my_classrooms ?? 0} loading={loading} />
      <StatCard label="My Students" value={stats?.my_students ?? 0} loading={loading} />
      <StatCard label="Homework Pending" value={stats?.homework_pending ?? 0} loading={loading} />
      <StatCard label="Attendance Rate" value={`${stats?.attendance_rate ?? 0}%`} loading={loading} />
    </div>
  )
}

export function SubjectManagementPanel({ token, schoolId }: { token: string; schoolId: string }) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [subjects, setSubjects] = useState<Subject[]>([])

  const load = useCallback(async () => {
    const res = await schoolAPI.listSubjects(token, schoolId)
    if (res.ok) setSubjects(res.data.subjects || [])
  }, [token, schoolId])

  useEffect(() => {
    void load()
  }, [load])

  const create = async () => {
    if (!name.trim() || !code.trim()) {
      toast.error('Name and code required')
      return
    }
    const res = await schoolAPI.createSubject(token, schoolId, name.trim(), code.trim())
    if (res.ok) {
      toast.success('Subject created')
      setName('')
      setCode('')
      await load()
    } else {
      toast.error((res.data as { detail?: string }).detail || 'Failed to create subject')
    }
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
      <h3 className="font-semibold mb-3 text-gray-900 dark:text-white">Subjects</h3>
      <div className="flex flex-wrap gap-2 mb-3">
        <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} className="max-w-[140px]" />
        <Input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="max-w-[100px]" />
        <Button size="sm" onClick={() => void create()}>
          Add
        </Button>
      </div>
      {subjects.length === 0 ? (
        <p className="text-sm text-gray-500">No subjects yet.</p>
      ) : (
        <ul className="text-sm space-y-1">
          {subjects.map((s) => (
            <li key={s.id} className="text-gray-700 dark:text-gray-300">
              {s.name} <span className="text-gray-400">({s.code})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
