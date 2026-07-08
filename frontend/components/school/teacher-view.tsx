'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  schoolAPI,
  isSchoolVerified,
  type ClassroomSummary,
  type HomeworkSummary,
  type AssignmentSummary,
  type SchoolContext,
  type SchoolSummary,
  type Subject,
  type SubmissionSummary,
  type TeacherAnalytics,
} from '@/lib/school/api'
import { LinkifiedText } from '@/components/content/linkified-text'

type Tab = 'classrooms' | 'homework' | 'assignments' | 'announcements' | 'grading'

export function TeacherView({
  token,
  context,
  onRefresh,
}: {
  token: string
  context: SchoolContext
  onRefresh: () => Promise<void>
}) {
  const [school, setSchool] = useState<SchoolSummary | null>(context.teacher_schools[0] ?? null)
  const [tab, setTab] = useState<Tab>('classrooms')
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<SchoolSummary[]>([])
  const [searching, setSearching] = useState(false)
  const [requestingId, setRequestingId] = useState<string | null>(null)
  const [classrooms, setClassrooms] = useState<ClassroomSummary[]>([])
  const [homework, setHomework] = useState<HomeworkSummary[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [stats, setStats] = useState<TeacherAnalytics | null>(null)
  const [pendingGrading, setPendingGrading] = useState<{
    homework_submissions: SubmissionSummary[]
    assignment_submissions: SubmissionSummary[]
  } | null>(null)
  const [selectedClassroom, setSelectedClassroom] = useState<string>('')
  const [className, setClassName] = useState('')
  const [classGrade, setClassGrade] = useState('')
  const [classSection, setClassSection] = useState('')
  const [hwTitle, setHwTitle] = useState('')
  const [hwDesc, setHwDesc] = useState('')
  const [hwDue, setHwDue] = useState('')
  const [hwClassroom, setHwClassroom] = useState('')
  const [hwSubject, setHwSubject] = useState('')
  const [aTitle, setATitle] = useState('')
  const [aDesc, setADesc] = useState('')
  const [aDue, setADue] = useState('')
  const [aClassroom, setAClassroom] = useState('')
  const [annTitle, setAnnTitle] = useState('')
  const [annContent, setAnnContent] = useState('')
  const [annClassroom, setAnnClassroom] = useState('')
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([])
  const [gradeMarks, setGradeMarks] = useState<Record<string, string>>({})
  const [gradeFeedback, setGradeFeedback] = useState<Record<string, string>>({})
  const [gradeMax, setGradeMax] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const hasApprovedSchool = context.teacher_schools.length > 0
  const pendingCount = context.pending_teacher_requests.length
  const verified = school ? isSchoolVerified(school) : false

  const loadWorkspace = useCallback(async () => {
    if (!school) return
    const [classRes, hwRes, subRes, statsRes, gradeRes] = await Promise.all([
      schoolAPI.listClassrooms(token, school.id),
      schoolAPI.listHomework(token, school.id),
      schoolAPI.listSubjects(token, school.id),
      schoolAPI.getTeacherAnalytics(token),
      schoolAPI.getPendingGrading(token),
    ])
    if (classRes.ok) setClassrooms(classRes.data.classrooms || [])
    if (hwRes.ok) setHomework(hwRes.data.homework || [])
    if (subRes.ok) setSubjects(subRes.data.subjects || [])
    if (statsRes.ok) setStats(statsRes.data)
    if (gradeRes.ok) setPendingGrading(gradeRes.data)
  }, [school, token])

  useEffect(() => {
    if (hasApprovedSchool && school) void loadWorkspace()
  }, [hasApprovedSchool, school, loadWorkspace])

  const runSearch = async () => {
    setSearching(true)
    try {
      const res = await schoolAPI.searchSchools(token, search)
      if (res.ok) setSearchResults(res.data.schools || [])
    } finally {
      setSearching(false)
    }
  }

  const requestJoin = async (schoolId: string) => {
    setRequestingId(schoolId)
    try {
      const res = await schoolAPI.requestTeacher(token, schoolId)
      if (res.ok) {
        toast.success(res.data.message || 'Request sent')
        await onRefresh()
        await runSearch()
      } else toast.error(res.data.detail || 'Failed')
    } finally {
      setRequestingId(null)
    }
  }

  const createClassroom = async () => {
    if (!school || !className.trim()) return
    setBusy(true)
    try {
      const res = await schoolAPI.createClassroom(token, school.id, {
        name: className.trim(),
        grade: classGrade,
        section: classSection,
      })
      if (res.ok) {
        toast.success('Classroom created')
        setClassName('')
        setClassGrade('')
        setClassSection('')
        await loadWorkspace()
        await onRefresh()
      } else toast.error(res.data.detail || 'Failed')
    } finally {
      setBusy(false)
    }
  }

  const postHomework = async () => {
    if (!hwTitle.trim() || !hwClassroom) return
    setBusy(true)
    try {
      const res = await schoolAPI.createHomework(token, {
        title: hwTitle.trim(),
        description: hwDesc,
        classroom_id: hwClassroom,
        due_date: hwDue || null,
        ...(hwSubject ? { subject_id: hwSubject } : {}),
      })
      if (res.ok) {
        toast.success('Homework posted')
        setHwTitle('')
        setHwDesc('')
        setHwDue('')
        await loadWorkspace()
      } else toast.error(res.data.detail || 'Failed')
    } finally {
      setBusy(false)
    }
  }

  const loadAssignments = async (classroomId: string) => {
    const res = await schoolAPI.listAssignments(token, classroomId)
    if (res.ok) setAssignments(res.data.assignments || [])
  }

  const postAssignment = async () => {
    if (!aTitle.trim() || !aClassroom) return
    setBusy(true)
    try {
      const res = await schoolAPI.createAssignment(token, aClassroom, {
        title: aTitle.trim(),
        description: aDesc,
        due_date: aDue || null,
      })
      if (res.ok) {
        toast.success('Assignment created')
        setATitle('')
        setADesc('')
        setADue('')
        await loadAssignments(aClassroom)
        await loadWorkspace()
      } else toast.error(res.data.detail || 'Failed')
    } finally {
      setBusy(false)
    }
  }

  const postAnnouncement = async () => {
    if (!annTitle.trim() || !annClassroom) return
    setBusy(true)
    try {
      const res = await schoolAPI.createAnnouncement(token, annClassroom, {
        title: annTitle.trim(),
        content: annContent,
      })
      if (res.ok) {
        toast.success('Announcement posted')
        setAnnTitle('')
        setAnnContent('')
      } else toast.error(res.data.detail || 'Failed')
    } finally {
      setBusy(false)
    }
  }

  const gradeHw = async (submissionId: string) => {
    const marks = parseInt(gradeMarks[submissionId] || '', 10)
    if (Number.isNaN(marks)) {
      toast.error('Enter marks')
      return
    }
    const res = await schoolAPI.gradeHomeworkSubmission(token, submissionId, {
      marks,
      max_marks: gradeMax[submissionId] ? parseInt(gradeMax[submissionId], 10) : undefined,
      feedback: gradeFeedback[submissionId],
    })
    if (res.ok) {
      toast.success('Graded')
      await loadWorkspace()
    } else toast.error(res.data.detail || 'Failed')
  }

  const gradeAssign = async (submissionId: string) => {
    const marks = parseInt(gradeMarks[submissionId] || '', 10)
    if (Number.isNaN(marks)) {
      toast.error('Enter marks')
      return
    }
    const res = await schoolAPI.gradeAssignmentSubmission(token, submissionId, {
      marks,
      max_marks: gradeMax[submissionId] ? parseInt(gradeMax[submissionId], 10) : undefined,
      feedback: gradeFeedback[submissionId],
    })
    if (res.ok) {
      toast.success('Graded')
      await loadWorkspace()
    } else toast.error(res.data.detail || 'Failed')
  }

  if (!hasApprovedSchool) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold">Teacher</h2>
          <p className="text-sm text-gray-500">Search an institution and request to join as a teacher.</p>
        </div>
        {pendingCount > 0 && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800">
            You have {pendingCount} pending request(s) awaiting Institution Admin approval.
          </div>
        )}
        <div className="flex gap-2">
          <Input placeholder="Search institution" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void runSearch()} />
          <Button onClick={() => void runSearch()} disabled={searching}>Search</Button>
        </div>
        <ul className="space-y-3">
          {searchResults.map((s) => (
            <li key={s.id} className="flex justify-between items-center bg-white dark:bg-gray-800 p-3 rounded-xl border text-sm">
              <div>
                <p className="font-medium">{s.name}</p>
                <p className="text-gray-500 text-xs">{s.address}</p>
                {s.membership_status && <p className="text-blue-600 text-xs capitalize">Status: {s.membership_status}</p>}
              </div>
              {!s.is_admin && s.membership_status !== 'approved' && (
                <Button
                  size="sm"
                  disabled={requestingId === s.id || s.membership_status === 'requested'}
                  onClick={() => void requestJoin(s.id)}
                >
                  {s.membership_status === 'requested' ? 'Requested' : 'Request to Join'}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Teacher Workspace</h2>
          <p className="text-sm text-gray-500">Manage classrooms, coursework, and grading.</p>
        </div>
        {context.teacher_schools.length > 1 && (
          <select
            className="px-3 py-2 rounded-lg border text-sm dark:bg-gray-800"
            value={school?.id || ''}
            onChange={(e) => setSchool(context.teacher_schools.find((s) => s.id === e.target.value) || null)}
          >
            {context.teacher_schools.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        )}
      </div>

      {!verified && school && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800">
          Institution verification is pending. You cannot create classrooms or coursework until Super Admin approves the institution.
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ['Classrooms', stats.my_classrooms],
            ['Students', stats.my_students],
            ['Active Homework', stats.homework_pending],
            ['Pending Grading', stats.pending_grading ?? 0],
          ].map(([label, val]) => (
            <div key={label as string} className="bg-white dark:bg-gray-800 p-3 rounded-xl border text-center">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-xl font-bold">{val}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b pb-2">
        {(['classrooms', 'homework', 'assignments', 'announcements', 'grading'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-lg text-sm capitalize ${tab === t ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'classrooms' && verified && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border space-y-2">
            <h3 className="font-semibold text-sm">Create Classroom</h3>
            <Input placeholder="Name" value={className} onChange={(e) => setClassName(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Grade" value={classGrade} onChange={(e) => setClassGrade(e.target.value)} />
              <Input placeholder="Section" value={classSection} onChange={(e) => setClassSection(e.target.value)} />
            </div>
            <Button size="sm" disabled={busy} onClick={() => void createClassroom()}>Create</Button>
          </div>
          <ul className="space-y-2">
            {classrooms.map((c) => (
              <li key={c.id} className="bg-white dark:bg-gray-800 p-3 rounded-xl border text-sm flex justify-between">
                <span>{c.name}</span>
                <span className="font-mono text-xs text-gray-500">Code: {c.join_code} · {c.student_count ?? 0} students</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'homework' && verified && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border space-y-2">
            <h3 className="font-semibold text-sm">Post Homework</h3>
            <Input placeholder="Title" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} />
            <select className="w-full px-3 py-2 rounded-lg border text-sm dark:bg-gray-800" value={hwClassroom} onChange={(e) => setHwClassroom(e.target.value)}>
              <option value="">Select classroom</option>
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className="w-full px-3 py-2 rounded-lg border text-sm dark:bg-gray-800" value={hwSubject} onChange={(e) => setHwSubject(e.target.value)}>
              <option value="">Subject (optional)</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <Input type="date" value={hwDue} onChange={(e) => setHwDue(e.target.value)} />
            <Textarea placeholder="Description" value={hwDesc} onChange={(e) => setHwDesc(e.target.value)} rows={2} />
            <Button size="sm" disabled={busy} onClick={() => void postHomework()}>Post</Button>
          </div>
          <ul className="space-y-2">
            {homework.map((h) => (
              <li key={h.id} className="bg-white dark:bg-gray-800 p-3 rounded-xl border text-sm">
                <p className="font-medium">{h.title}</p>
                <p className="text-gray-500 text-xs whitespace-pre-wrap">
                  <LinkifiedText text={h.description || ''} />
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'assignments' && verified && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border space-y-2">
            <h3 className="font-semibold text-sm">Create Assignment</h3>
            <Input placeholder="Title" value={aTitle} onChange={(e) => setATitle(e.target.value)} />
            <select
              className="w-full px-3 py-2 rounded-lg border text-sm dark:bg-gray-800"
              value={aClassroom}
              onChange={(e) => {
                setAClassroom(e.target.value)
                if (e.target.value) void loadAssignments(e.target.value)
              }}
            >
              <option value="">Select classroom</option>
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Input type="date" value={aDue} onChange={(e) => setADue(e.target.value)} />
            <Textarea placeholder="Description" value={aDesc} onChange={(e) => setADesc(e.target.value)} rows={2} />
            <Button size="sm" disabled={busy} onClick={() => void postAssignment()}>Create</Button>
          </div>
          <ul className="space-y-2">
            {assignments.map((a) => (
              <li key={a.id} className="bg-white dark:bg-gray-800 p-3 rounded-xl border text-sm">
                <p className="font-medium">{a.title}</p>
                <p className="text-gray-500 text-xs">Due: {a.due_date ? new Date(a.due_date).toLocaleDateString() : '—'}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'announcements' && verified && (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border space-y-2">
          <h3 className="font-semibold text-sm">Post Announcement</h3>
          <select className="w-full px-3 py-2 rounded-lg border text-sm dark:bg-gray-800" value={annClassroom} onChange={(e) => setAnnClassroom(e.target.value)}>
            <option value="">Select classroom</option>
            {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Input placeholder="Title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
          <Textarea placeholder="Content" value={annContent} onChange={(e) => setAnnContent(e.target.value)} rows={3} />
          <Button size="sm" disabled={busy} onClick={() => void postAnnouncement()}>Post</Button>
        </div>
      )}

      {tab === 'grading' && (
        <div className="space-y-6">
          <div>
            <h3 className="font-semibold mb-2">Homework Submissions</h3>
            {!pendingGrading?.homework_submissions.length ? (
              <p className="text-sm text-gray-500">No pending homework to grade.</p>
            ) : (
              <ul className="space-y-4">
                {pendingGrading.homework_submissions.map((s) => (
                  <li key={s.id} className="bg-white dark:bg-gray-800 p-4 rounded-xl border text-sm space-y-2">
                    <p><strong>{s.homework?.title}</strong> — {s.student?.name}</p>
                    <p className="text-gray-600 whitespace-pre-wrap">
                      <LinkifiedText text={s.content || ''} />
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Input placeholder="Marks" className="max-w-[80px]" value={gradeMarks[s.id] || ''} onChange={(e) => setGradeMarks((p) => ({ ...p, [s.id]: e.target.value }))} />
                      <Input placeholder="Max" className="max-w-[80px]" value={gradeMax[s.id] || ''} onChange={(e) => setGradeMax((p) => ({ ...p, [s.id]: e.target.value }))} />
                      <Input placeholder="Feedback" className="flex-1 min-w-[120px]" value={gradeFeedback[s.id] || ''} onChange={(e) => setGradeFeedback((p) => ({ ...p, [s.id]: e.target.value }))} />
                      <Button size="sm" onClick={() => void gradeHw(s.id)}>Grade</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="font-semibold mb-2">Assignment Submissions</h3>
            {!pendingGrading?.assignment_submissions.length ? (
              <p className="text-sm text-gray-500">No pending assignments to grade.</p>
            ) : (
              <ul className="space-y-4">
                {pendingGrading.assignment_submissions.map((s) => (
                  <li key={s.id} className="bg-white dark:bg-gray-800 p-4 rounded-xl border text-sm space-y-2">
                    <p><strong>{s.assignment?.title}</strong> — {s.student?.name}</p>
                    <p className="text-gray-600 whitespace-pre-wrap">
                      <LinkifiedText text={s.content || ''} />
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Input placeholder="Marks" className="max-w-[80px]" value={gradeMarks[s.id] || ''} onChange={(e) => setGradeMarks((p) => ({ ...p, [s.id]: e.target.value }))} />
                      <Input placeholder="Max" className="max-w-[80px]" value={gradeMax[s.id] || ''} onChange={(e) => setGradeMax((p) => ({ ...p, [s.id]: e.target.value }))} />
                      <Input placeholder="Feedback" className="flex-1 min-w-[120px]" value={gradeFeedback[s.id] || ''} onChange={(e) => setGradeFeedback((p) => ({ ...p, [s.id]: e.target.value }))} />
                      <Button size="sm" onClick={() => void gradeAssign(s.id)}>Grade</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
