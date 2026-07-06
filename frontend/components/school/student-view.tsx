'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  schoolAPI,
  type AssignmentSummary,
  type ClassroomSummary,
  type HomeworkSummary,
  type StudentAnalytics,
} from '@/lib/school/api'

export function StudentView({ token }: { token: string }) {
  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [classrooms, setClassrooms] = useState<ClassroomSummary[]>([])
  const [homework, setHomework] = useState<HomeworkSummary[]>([])
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([])
  const [stats, setStats] = useState<StudentAnalytics | null>(null)
  const [submitContent, setSubmitContent] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [classRes, hwRes, aRes, statsRes] = await Promise.all([
      schoolAPI.getMyClassrooms(token),
      schoolAPI.getStudentHomework(token),
      schoolAPI.getStudentAssignments(token),
      schoolAPI.getStudentAnalytics(token),
    ])
    if (classRes.ok) setClassrooms(classRes.data.classrooms || [])
    if (hwRes.ok) setHomework(hwRes.data.homework || [])
    if (aRes.ok) setAssignments(aRes.data.assignments || [])
    if (statsRes.ok) setStats(statsRes.data)
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  const join = async () => {
    const code = joinCode.trim().toUpperCase()
    if (!code) {
      toast.error('Enter a join code')
      return
    }
    setJoining(true)
    try {
      const res = await schoolAPI.joinClassroom(token, code)
      if (res.ok) {
        toast.success(res.data.message || 'Joined classroom')
        setJoinCode('')
        await load()
      } else toast.error(res.data.detail || 'Invalid join code')
    } finally {
      setJoining(false)
    }
  }

  const submitHw = async (homeworkId: string) => {
    const content = (submitContent[homeworkId] || '').trim()
    if (!content) {
      toast.error('Enter your submission')
      return
    }
    setBusyId(homeworkId)
    try {
      const res = await schoolAPI.submitHomework(token, homeworkId, content)
      if (res.ok) {
        toast.success('Homework submitted')
        setSubmitContent((p) => ({ ...p, [homeworkId]: '' }))
        await load()
      } else toast.error(res.data.detail || 'Failed')
    } finally {
      setBusyId(null)
    }
  }

  const submitAssign = async (assignmentId: string) => {
    const content = (submitContent[assignmentId] || '').trim()
    if (!content) {
      toast.error('Enter your submission')
      return
    }
    setBusyId(assignmentId)
    try {
      const res = await schoolAPI.submitAssignment(token, assignmentId, content)
      if (res.ok) {
        toast.success('Assignment submitted')
        setSubmitContent((p) => ({ ...p, [assignmentId]: '' }))
        await load()
      } else toast.error(res.data.detail || 'Failed')
    } finally {
      setBusyId(null)
    }
  }

  const statusBadge = (status?: string) => {
    if (status === 'graded') return <Badge className="bg-emerald-600">Graded</Badge>
    if (status === 'submitted') return <Badge variant="secondary">Submitted</Badge>
    return <Badge variant="outline">Not submitted</Badge>
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Student</h2>
        <p className="text-sm text-gray-500">Join classrooms, submit work, and view feedback.</p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ['Homework Today', stats.homework_today],
            ['Upcoming Assignments', stats.upcoming_assignments],
            ['Awaiting Grade', stats.pending_submissions ?? 0],
            ['Graded', stats.graded_submissions ?? 0],
          ].map(([label, val]) => (
            <div key={label as string} className="bg-white dark:bg-gray-800 p-3 rounded-xl border text-center">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-xl font-bold">{val}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border max-w-md">
        <h3 className="font-semibold text-sm mb-2">Join Classroom</h3>
        <Input
          placeholder="Join code"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === 'Enter' && void join()}
          className="font-mono uppercase mb-2"
        />
        <Button className="w-full" disabled={joining} onClick={() => void join()}>
          {joining ? 'Joining…' : 'Join'}
        </Button>
      </div>

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
        <h3 className="font-semibold mb-2">My Classrooms ({classrooms.length})</h3>
        {classrooms.length === 0 ? (
          <p className="text-sm text-gray-500">No classrooms yet. Ask your teacher for a join code.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {classrooms.map((c) => (
              <li key={c.id}>{c.name} {c.grade && `· Grade ${c.grade}`}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
        <h3 className="font-semibold mb-3">Homework</h3>
        {homework.length === 0 ? (
          <p className="text-sm text-gray-500">No homework assigned.</p>
        ) : (
          <ul className="space-y-4">
            {homework.map((h) => (
              <li key={h.id} className="border-b border-gray-100 dark:border-gray-700 pb-4">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div>
                    <p className="font-medium">{h.title}</p>
                    <p className="text-xs text-gray-500">{h.description}</p>
                    {h.due_date && <p className="text-xs text-gray-400">Due {new Date(h.due_date).toLocaleDateString()}</p>}
                  </div>
                  {statusBadge(h.submission?.status)}
                </div>
                {h.submission?.status === 'graded' ? (
                  <div className="text-sm bg-emerald-50 dark:bg-emerald-950/30 p-3 rounded-lg">
                    <p>Marks: {h.submission.marks}{h.submission.max_marks != null ? ` / ${h.submission.max_marks}` : ''}</p>
                    {h.submission.feedback && <p className="text-gray-600 mt-1">Feedback: {h.submission.feedback}</p>}
                  </div>
                ) : h.submission?.status === 'submitted' ? (
                  <p className="text-sm text-gray-500">Submitted — awaiting teacher review.</p>
                ) : (
                  <div className="space-y-2">
                    <Textarea
                      placeholder="Your answer / submission"
                      rows={3}
                      value={submitContent[h.id] || ''}
                      onChange={(e) => setSubmitContent((p) => ({ ...p, [h.id]: e.target.value }))}
                    />
                    <Button size="sm" disabled={busyId === h.id} onClick={() => void submitHw(h.id)}>
                      Submit Homework
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border">
        <h3 className="font-semibold mb-3">Assignments</h3>
        {assignments.length === 0 ? (
          <p className="text-sm text-gray-500">No assignments yet.</p>
        ) : (
          <ul className="space-y-4">
            {assignments.map((a) => (
              <li key={a.id} className="border-b border-gray-100 dark:border-gray-700 pb-4">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div>
                    <p className="font-medium">{a.title}</p>
                    <p className="text-xs text-gray-500">{a.description}</p>
                    {a.due_date && <p className="text-xs text-gray-400">Due {new Date(a.due_date).toLocaleDateString()}</p>}
                  </div>
                  {statusBadge(a.submission?.status)}
                </div>
                {a.submission?.status === 'graded' ? (
                  <div className="text-sm bg-emerald-50 dark:bg-emerald-950/30 p-3 rounded-lg">
                    <p>Marks: {a.submission.marks}{a.submission.max_marks != null ? ` / ${a.submission.max_marks}` : ''}</p>
                    {a.submission.feedback && <p className="text-gray-600 mt-1">Feedback: {a.submission.feedback}</p>}
                  </div>
                ) : a.submission?.status === 'submitted' ? (
                  <p className="text-sm text-gray-500">Submitted — awaiting teacher review.</p>
                ) : (
                  <div className="space-y-2">
                    <Textarea
                      placeholder="Your assignment submission"
                      rows={3}
                      value={submitContent[a.id] || ''}
                      onChange={(e) => setSubmitContent((p) => ({ ...p, [a.id]: e.target.value }))}
                    />
                    <Button size="sm" disabled={busyId === a.id} onClick={() => void submitAssign(a.id)}>
                      Submit Assignment
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
