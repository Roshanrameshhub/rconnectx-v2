'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AuditLogPanel,
  InstitutionAnalyticsPanel,
  SubjectManagementPanel,
  TeacherAnalyticsPanel,
} from '@/components/school/school-erp-panels'
import {
  schoolAPI,
  type SchoolContext,
  type SchoolSummary,
  type TeacherMembership,
} from '@/lib/school/api'
import { TeacherWorkspacePanel } from '@/components/school/teacher-workspace-panel'

interface InstitutionAdminPanelProps {
  token: string
  context: SchoolContext
  onRefresh: () => Promise<void>
}

export function InstitutionAdminPanel({ token, context, onRefresh }: InstitutionAdminPanelProps) {
  const [selectedAdminSchool, setSelectedAdminSchool] = useState<SchoolSummary | null>(
    context.admin_schools[0] ?? null
  )
  const [requests, setRequests] = useState<TeacherMembership[]>([])
  const [teachers, setTeachers] = useState<TeacherMembership[]>([])
  const [loading, setLoading] = useState(false)

  const loadAdminData = useCallback(async () => {
    if (!selectedAdminSchool) return
    setLoading(true)
    try {
      const [reqRes, teacherRes] = await Promise.all([
        schoolAPI.listTeacherRequests(token, selectedAdminSchool.id),
        schoolAPI.listTeachers(token, selectedAdminSchool.id),
      ])
      if (reqRes.ok) setRequests(reqRes.data.requests || [])
      if (teacherRes.ok) setTeachers(teacherRes.data.teachers || [])
    } finally {
      setLoading(false)
    }
  }, [selectedAdminSchool, token])

  useEffect(() => {
    void loadAdminData()
  }, [loadAdminData])

  useEffect(() => {
    if (!selectedAdminSchool && context.admin_schools.length > 0) {
      setSelectedAdminSchool(context.admin_schools[0])
    }
  }, [context.admin_schools, selectedAdminSchool])

  const handleApprove = async (userId: string) => {
    if (!selectedAdminSchool) return
    const res = await schoolAPI.approveTeacher(token, selectedAdminSchool.id, userId)
    if (res.ok) {
      toast.success('Teacher approved')
      await loadAdminData()
      await onRefresh()
    } else {
      toast.error((res.data as { detail?: string }).detail || 'Could not approve teacher')
    }
  }

  const handleReject = async (userId: string) => {
    if (!selectedAdminSchool) return
    const res = await schoolAPI.rejectTeacher(token, selectedAdminSchool.id, userId)
    if (res.ok) {
      toast.success('Teacher request rejected')
      await loadAdminData()
    } else {
      toast.error((res.data as { detail?: string }).detail || 'Could not reject request')
    }
  }

  const handleRemove = async (userId: string) => {
    if (!selectedAdminSchool) return
    const res = await schoolAPI.removeTeacher(token, selectedAdminSchool.id, userId)
    if (res.ok) {
      toast.success('Teacher removed')
      await loadAdminData()
      await onRefresh()
    } else {
      toast.error((res.data as { detail?: string }).detail || 'Could not remove teacher')
    }
  }

  if (context.admin_schools.length === 0) return null

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Institution Admin</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Approve teachers and manage your institution.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {context.admin_schools.map((school) => (
          <button
            key={school.id}
            type="button"
            onClick={() => setSelectedAdminSchool(school)}
            className={`px-3 py-1.5 rounded-lg text-sm ${
              selectedAdminSchool?.id === school.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
            }`}
          >
            {school.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold mb-3 text-gray-900 dark:text-white">Pending Teacher Requests</h3>
          {loading ? (
            <p className="text-sm text-gray-500">Loading...</p>
          ) : requests.length === 0 ? (
            <p className="text-sm text-gray-500">No pending requests.</p>
          ) : (
            <ul className="space-y-3">
              {requests.map((req) => (
                <li key={req.id} className="flex items-center justify-between gap-3 border-b border-gray-100 dark:border-gray-700 pb-3">
                  <div>
                    <p className="font-medium text-sm text-gray-900 dark:text-white">
                      {req.user?.name || req.user_id}
                    </p>
                    <p className="text-xs text-gray-500">{req.user?.email}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => void handleApprove(req.user_id)}>
                      Approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void handleReject(req.user_id)}>
                      Reject
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold mb-3 text-gray-900 dark:text-white">Approved Teachers</h3>
          {teachers.length === 0 ? (
            <p className="text-sm text-gray-500">No approved teachers yet.</p>
          ) : (
            <ul className="space-y-3">
              {teachers.map((teacher) => (
                <li key={teacher.id} className="flex items-center justify-between gap-3 border-b border-gray-100 dark:border-gray-700 pb-3">
                  <div>
                    <p className="font-medium text-sm text-gray-900 dark:text-white">
                      {teacher.user?.name || teacher.user_id}
                    </p>
                    <p className="text-xs text-gray-500">{teacher.user?.email}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => void handleRemove(teacher.user_id)}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {selectedAdminSchool && (
        <div className="space-y-4">
          <InstitutionAnalyticsPanel token={token} school={selectedAdminSchool} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <AuditLogPanel token={token} schoolId={selectedAdminSchool.id} />
            <SubjectManagementPanel token={token} schoolId={selectedAdminSchool.id} />
          </div>
        </div>
      )}
    </div>
  )
}

interface TeacherJoinPanelProps {
  token: string
  context: SchoolContext
  onRefresh: () => Promise<void>
}

export function TeacherJoinPanel({ token, context, onRefresh }: TeacherJoinPanelProps) {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<SchoolSummary[]>([])
  const [searching, setSearching] = useState(false)
  const [requestingId, setRequestingId] = useState<string | null>(null)

  const runSearch = async () => {
    setSearching(true)
    try {
      const res = await schoolAPI.searchSchools(token, search)
      if (res.ok) setResults(res.data.schools || [])
      else toast.error('Search failed')
    } finally {
      setSearching(false)
    }
  }

  const requestJoin = async (schoolId: string) => {
    setRequestingId(schoolId)
    try {
      const res = await schoolAPI.requestTeacher(token, schoolId)
      if (res.ok) {
        toast.success((res.data as { message?: string }).message || 'Request sent')
        await onRefresh()
        await runSearch()
      } else {
        toast.error((res.data as { detail?: string }).detail || 'Request failed')
      }
    } finally {
      setRequestingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <TeacherAnalyticsPanel token={token} />
      <TeacherWorkspacePanel
        token={token}
        schools={context.teacher_schools}
        teachingClassrooms={context.teaching_classrooms}
        onRefresh={onRefresh}
      />
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Teacher</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Search an institution and request to join as a teacher.
        </p>
      </div>

      {context.teacher_schools.length > 0 && (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-sm mb-2 text-gray-900 dark:text-white">My Institutions</h3>
          <ul className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
            {context.teacher_schools.map((s) => (
              <li key={s.id}>{s.name}</li>
            ))}
          </ul>
        </div>
      )}

      {context.pending_teacher_requests.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-xl border border-amber-200 dark:border-amber-800">
          <p className="text-sm text-amber-800 dark:text-amber-200">
            {context.pending_teacher_requests.length} pending request(s) awaiting admin approval.
          </p>
        </div>
      )}

      {context.teaching_classrooms.length > 0 && (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-sm mb-2 text-gray-900 dark:text-white">My Classrooms</h3>
          <ul className="space-y-2 text-sm">
            {context.teaching_classrooms.map((c) => (
              <li key={c.id} className="flex justify-between gap-2 text-gray-700 dark:text-gray-300">
                <span>{c.name}</span>
                <span className="font-mono text-xs">{c.join_code}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold mb-3 text-gray-900 dark:text-white">Find Institution</h3>
        <div className="flex gap-2 mb-4">
          <Input
            placeholder="Search by name or address"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void runSearch()}
          />
          <Button onClick={() => void runSearch()} disabled={searching}>
            {searching ? 'Searching...' : 'Search'}
          </Button>
        </div>
        <ul className="space-y-3">
          {results.map((school) => (
            <li key={school.id} className="flex items-center justify-between gap-3 border-b border-gray-100 dark:border-gray-700 pb-3">
              <div>
                <p className="font-medium text-sm text-gray-900 dark:text-white">{school.name}</p>
                <p className="text-xs text-gray-500">{school.address || 'No address'}</p>
                {school.membership_status && (
                  <p className="text-xs text-blue-600 capitalize">Status: {school.membership_status}</p>
                )}
              </div>
              {!school.is_admin && school.membership_status !== 'approved' && (
                <Button
                  size="sm"
                  disabled={requestingId === school.id || school.membership_status === 'requested'}
                  onClick={() => void requestJoin(school.id)}
                >
                  {school.membership_status === 'requested'
                    ? 'Requested'
                    : requestingId === school.id
                      ? 'Sending...'
                      : 'Request to Join'}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

interface StudentHomeworkPanelProps {
  token: string
  classrooms: SchoolContext['student_classrooms']
}

export function StudentHomeworkPanel({ token, classrooms }: StudentHomeworkPanelProps) {
  const [homework, setHomework] = useState<
    Awaited<ReturnType<typeof schoolAPI.getStudentHomework>>['data']['homework']
  >([])
  const [stats, setStats] = useState<{
    homework_today: number
    upcoming_assignments: number
    attendance_percentage: number
  } | null>(null)

  useEffect(() => {
    void (async () => {
      const [hwRes, statRes] = await Promise.all([
        schoolAPI.getStudentHomework(token),
        schoolAPI.getStudentAnalytics(token),
      ])
      if (hwRes.ok) setHomework(hwRes.data.homework || [])
      if (statRes.ok) {
        setStats({
          homework_today: statRes.data.homework_today,
          upcoming_assignments: statRes.data.upcoming_assignments,
          attendance_percentage: statRes.data.attendance_percentage,
        })
      }
    })()
  }, [token])

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Student</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Classrooms you joined and homework assigned to you.
        </p>
      </div>
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
            <p className="text-xs text-gray-500">Today's Homework</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.homework_today}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
            <p className="text-xs text-gray-500">Upcoming Assignments</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.upcoming_assignments}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
            <p className="text-xs text-gray-500">Attendance</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.attendance_percentage}%</p>
          </div>
        </div>
      )}
      {classrooms.length > 0 && (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-sm mb-2">My Classrooms ({classrooms.length})</h3>
          <ul className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
            {classrooms.map((c) => (
              <li key={c.id}>{c.name}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold text-sm mb-3">Homework</h3>
        {homework.length === 0 ? (
          <p className="text-sm text-gray-500">No homework yet.</p>
        ) : (
          <ul className="space-y-3">
            {homework.map((h) => (
              <li key={h.id} className="border-b border-gray-100 dark:border-gray-700 pb-3">
                <p className="font-medium text-sm text-gray-900 dark:text-white">{h.title}</p>
                <p className="text-xs text-gray-500">{h.description}</p>
                {h.due_date && (
                  <p className="text-xs text-gray-400 mt-1">
                    Due {new Date(h.due_date).toLocaleDateString()}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
