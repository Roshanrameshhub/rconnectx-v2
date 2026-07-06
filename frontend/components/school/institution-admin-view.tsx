'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  schoolAPI,
  isSchoolVerified,
  type AuditLogEntry,
  type ClassroomSummary,
  type InstitutionAnalytics,
  type SchoolContext,
  type SchoolSummary,
  type Subject,
  type TeacherMembership,
  type AcademicYear,
} from '@/lib/school/api'

function VerificationBanner({ school }: { school: SchoolSummary }) {
  const status = (school.verification_status || 'pending').toLowerCase()
  if (isSchoolVerified(school)) {
    return (
      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-200">
        <strong>Institution verified.</strong> Teachers can create classrooms and manage coursework.
      </div>
    )
  }
  if (status === 'rejected') {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-800 dark:text-rose-200">
        <strong>Institution verification rejected.</strong> Contact support or update your registration documents.
      </div>
    )
  }
  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
      <strong>Institution verification pending.</strong> A Super Admin must approve your institution at{' '}
      <code className="text-xs">/admin/schools</code> before teachers can create classrooms. This is separate from
      your personal profile verification.
    </div>
  )
}

export function InstitutionAdminView({
  token,
  context,
  onRefresh,
}: {
  token: string
  context: SchoolContext
  onRefresh: () => Promise<void>
}) {
  const [school, setSchool] = useState<SchoolSummary | null>(context.admin_schools[0] ?? null)
  const [requests, setRequests] = useState<TeacherMembership[]>([])
  const [teachers, setTeachers] = useState<TeacherMembership[]>([])
  const [classrooms, setClassrooms] = useState<ClassroomSummary[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [years, setYears] = useState<AcademicYear[]>([])
  const [stats, setStats] = useState<InstitutionAnalytics | null>(null)
  const [activity, setActivity] = useState<AuditLogEntry[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [subjectName, setSubjectName] = useState('')
  const [subjectCode, setSubjectCode] = useState('')
  const [yearName, setYearName] = useState('')
  const [searchQ, setSearchQ] = useState('')
  const [searchResults, setSearchResults] = useState<Record<string, unknown[]> | null>(null)

  const load = useCallback(async () => {
    if (!school) return
    setLoading(true)
    try {
      const [reqRes, teacherRes, classRes, subRes, yearRes, statsRes, actRes, auditRes] = await Promise.all([
        schoolAPI.listTeacherRequests(token, school.id),
        schoolAPI.listTeachers(token, school.id),
        schoolAPI.listClassrooms(token, school.id),
        schoolAPI.listSubjects(token, school.id),
        schoolAPI.listAcademicYears(token, school.id),
        schoolAPI.getInstitutionAnalytics(token, school.id),
        schoolAPI.getActivityTimeline(token, school.id),
        schoolAPI.getAuditLogs(token, school.id),
      ])
      if (reqRes.ok) setRequests(reqRes.data.requests || [])
      if (teacherRes.ok) setTeachers(teacherRes.data.teachers || [])
      if (classRes.ok) setClassrooms(classRes.data.classrooms || [])
      if (subRes.ok) setSubjects(subRes.data.subjects || [])
      if (yearRes.ok) setYears(yearRes.data.academic_years || [])
      if (statsRes.ok) setStats(statsRes.data)
      if (actRes.ok) setActivity(actRes.data.activities || [])
      if (auditRes.ok) setAuditLogs(auditRes.data.audit_logs || [])
    } finally {
      setLoading(false)
    }
  }, [school, token])

  useEffect(() => {
    void load()
  }, [load])

  const approve = async (userId: string) => {
    if (!school) return
    const res = await schoolAPI.approveTeacher(token, school.id, userId)
    if (res.ok) {
      toast.success('Teacher approved')
      await load()
      await onRefresh()
    } else toast.error(res.data.detail || 'Failed')
  }

  const reject = async (userId: string) => {
    if (!school) return
    const res = await schoolAPI.rejectTeacher(token, school.id, userId)
    if (res.ok) {
      toast.success('Request rejected')
      await load()
    } else toast.error(res.data.detail || 'Failed')
  }

  const remove = async (userId: string) => {
    if (!school) return
    const res = await schoolAPI.removeTeacher(token, school.id, userId)
    if (res.ok) {
      toast.success('Teacher removed')
      await load()
      await onRefresh()
    } else toast.error(res.data.detail || 'Failed')
  }

  const addSubject = async () => {
    if (!school || !subjectName.trim() || !subjectCode.trim()) return
    const res = await schoolAPI.createSubject(token, school.id, subjectName.trim(), subjectCode.trim().toUpperCase())
    if (res.ok) {
      toast.success('Subject created')
      setSubjectName('')
      setSubjectCode('')
      await load()
    } else toast.error(res.data.detail || 'Failed')
  }

  const addYear = async () => {
    if (!school || !yearName.trim()) return
    const res = await schoolAPI.createAcademicYear(token, school.id, yearName.trim())
    if (res.ok) {
      toast.success('Academic year created')
      setYearName('')
      await load()
    } else toast.error(res.data.detail || 'Failed')
  }

  const runSearch = async () => {
    if (!school || !searchQ.trim()) return
    const res = await schoolAPI.searchEntities(token, school.id, searchQ.trim())
    if (res.ok) setSearchResults(res.data.results || {})
    else toast.error('Search failed')
  }

  if (!school) return <p className="text-sm text-gray-500">No institution found. Register as an institution during signup.</p>

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{school.name}</h2>
        <p className="text-sm text-gray-500">{school.address || 'No address'}</p>
      </div>

      {context.admin_schools.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {context.admin_schools.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSchool(s)}
              className={`px-3 py-1.5 rounded-lg text-sm ${
                school.id === s.id ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      <VerificationBanner school={school} />

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ['Teachers', stats.total_teachers],
            ['Pending Requests', stats.pending_requests],
            ['Students', stats.total_students],
            ['Classrooms', stats.total_classrooms],
            ['Pending HW Grading', stats.submissions_pending ?? 0],
            ['Pending Assignment Grading', stats.assignment_submissions_pending ?? 0],
            ['Homework Today', stats.homework_created_today],
          ].map(([label, value]) => (
            <div key={label as string} className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-2xl font-bold">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
          <h3 className="font-semibold mb-3">Pending Teacher Requests</h3>
          {loading ? <p className="text-sm text-gray-500">Loading…</p> : requests.length === 0 ? (
            <p className="text-sm text-gray-500">No pending requests.</p>
          ) : (
            <ul className="space-y-3">
              {requests.map((r) => (
                <li key={r.id} className="flex justify-between items-center gap-2 text-sm">
                  <span>{r.user?.name || r.user_id}</span>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => void approve(r.user_id)}>Approve</Button>
                    <Button size="sm" variant="outline" onClick={() => void reject(r.user_id)}>Reject</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
          <h3 className="font-semibold mb-3">Approved Teachers</h3>
          {teachers.length === 0 ? (
            <p className="text-sm text-gray-500">No teachers yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {teachers.map((t) => (
                <li key={t.id} className="flex justify-between">
                  <span>{t.user?.name} <span className="text-gray-400">({t.user?.email})</span></span>
                  <Button size="sm" variant="outline" onClick={() => void remove(t.user_id)}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
        <h3 className="font-semibold mb-3">Classrooms ({classrooms.length})</h3>
        {classrooms.length === 0 ? (
          <p className="text-sm text-gray-500">No classrooms yet. Approved teachers create classrooms after verification.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {classrooms.map((c) => (
              <li key={c.id} className="flex justify-between gap-2">
                <span>{c.name} {c.grade && `· Grade ${c.grade}`}</span>
                <span className="text-gray-400 font-mono text-xs">{c.join_code} · {c.student_count ?? 0} students</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
          <h3 className="font-semibold mb-3">Subjects</h3>
          <div className="flex gap-2 mb-3">
            <Input placeholder="Name" value={subjectName} onChange={(e) => setSubjectName(e.target.value)} className="max-w-[120px]" />
            <Input placeholder="Code" value={subjectCode} onChange={(e) => setSubjectCode(e.target.value.toUpperCase())} className="max-w-[80px]" />
            <Button size="sm" onClick={() => void addSubject()}>Add</Button>
          </div>
          <ul className="text-sm space-y-1">
            {subjects.map((s) => (
              <li key={s.id}>{s.name} <span className="text-gray-400">({s.code})</span></li>
            ))}
          </ul>
        </div>

        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
          <h3 className="font-semibold mb-3">Academic Years</h3>
          <div className="flex gap-2 mb-3">
            <Input placeholder="e.g. 2026-27" value={yearName} onChange={(e) => setYearName(e.target.value)} />
            <Button size="sm" onClick={() => void addYear()}>Add</Button>
          </div>
          <ul className="text-sm space-y-1">
            {years.map((y) => (
              <li key={y.id}>
                {y.name}
                {y.is_current && <Badge className="ml-2" variant="secondary">current</Badge>}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
        <h3 className="font-semibold mb-3">Search</h3>
        <div className="flex gap-2 mb-3">
          <Input placeholder="Search teachers, classrooms, homework…" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void runSearch()} />
          <Button size="sm" onClick={() => void runSearch()}>Search</Button>
        </div>
        {searchResults && (
          <pre className="text-xs overflow-auto max-h-40 bg-gray-50 dark:bg-gray-900 p-2 rounded">
            {JSON.stringify(searchResults, null, 2)}
          </pre>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
          <h3 className="font-semibold mb-3">Activity Timeline</h3>
          {activity.length === 0 ? <p className="text-sm text-gray-500">No activity yet.</p> : (
            <ul className="text-sm space-y-2 max-h-48 overflow-y-auto">
              {activity.map((a) => (
                <li key={a.id}>{a.label || a.action} <span className="text-gray-400 text-xs">{a.created_at && new Date(a.created_at).toLocaleString()}</span></li>
              ))}
            </ul>
          )}
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
          <h3 className="font-semibold mb-3">Audit Log</h3>
          {auditLogs.length === 0 ? <p className="text-sm text-gray-500">No entries.</p> : (
            <ul className="text-sm space-y-2 max-h-48 overflow-y-auto">
              {auditLogs.map((l) => (
                <li key={l.id}>{l.action} · {l.entity} <span className="text-gray-400 text-xs block">{l.created_at && new Date(l.created_at).toLocaleString()}</span></li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
