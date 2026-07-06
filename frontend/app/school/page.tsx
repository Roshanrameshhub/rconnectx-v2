'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/lib/store'
import { getApiBaseUrl } from '@/lib/config/api'
import { ToolPageShell } from '@/components/layout/tool-page-shell'
import { SchoolProvider, useSchoolContext } from '@/contexts/SchoolContext'
import { NotificationBell } from '@/components/school/school-erp-panels'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function SchoolPageContent() {
  const {
    role,
    school,
    classrooms,
    homework,
    announcements,
    pendingTeachers,
    approvedTeachers,
    academicYears,
    subjects,
    stats,
    loading,
    error,
    refresh,
    mutate,
  } = useSchoolContext()

  const token = useAuthStore((s) => s.token)
  const baseUrl = getApiBaseUrl()

  // Form states
  const [className, setClassName] = useState('')
  const [classGrade, setClassGrade] = useState('')
  const [classSection, setClassSection] = useState('')
  const [homeworkTitle, setHomeworkTitle] = useState('')
  const [homeworkDesc, setHomeworkDesc] = useState('')
  const [homeworkDueDate, setHomeworkDueDate] = useState('')
  const [selectedClassroomId, setSelectedClassroomId] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [creatingClassroom, setCreatingClassroom] = useState(false)
  const [creatingHomework, setCreatingHomework] = useState(false)
  const [joining, setJoining] = useState(false)

  // ─── Join Classroom ────────────────────────────────────
  const joinClassroom = async () => {
    const code = joinCode.trim().toUpperCase()
    if (!code) {
      toast.error('Please enter a join code')
      return
    }
    setJoining(true)
    try {
      await mutate(async () => {
        const res = await fetch(`${baseUrl}/schools/classroom/join`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ join_code: code }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({} as { message?: string; detail?: string }))
          throw new Error(typeof data.detail === 'string' ? data.detail : data.message || 'Invalid join code')
        }
        const data = await res.json()
        if (data.message?.toLowerCase().includes('already joined')) {
          toast.info(data.message)
        } else {
          toast.success(data.message || 'Joined classroom successfully')
        }
        setJoinCode('')
      })
    } catch (err) {
      console.error('Error joining classroom:', err)
    } finally {
      setJoining(false)
    }
  }

  // ─── Create Classroom ──────────────────────────────────
  const createClassroom = async () => {
    if (!className.trim() || !school?.id) {
      toast.error('Enter a classroom name')
      return
    }
    setCreatingClassroom(true)
    try {
      await mutate(async () => {
        const res = await fetch(`${baseUrl}/schools/${school.id}/classrooms/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: className.trim(),
            grade: classGrade,
            section: classSection,
          }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({} as { detail?: string }))
          throw new Error(typeof data.detail === 'string' ? data.detail : 'Error creating classroom')
        }
        toast.success('Classroom created!')
        setClassName('')
        setClassGrade('')
        setClassSection('')
      })
    } catch (err) {
      console.error('Error:', err)
    } finally {
      setCreatingClassroom(false)
    }
  }

  // ─── Create Homework ───────────────────────────────────
  const createHomework = async () => {
    if (!homeworkTitle.trim() || !selectedClassroomId) {
      toast.error('Enter a title and select a classroom')
      return
    }
    setCreatingHomework(true)
    try {
      await mutate(async () => {
        const res = await fetch(`${baseUrl}/schools/homework/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: homeworkTitle.trim(),
            description: homeworkDesc.trim(),
            classroom_id: selectedClassroomId,
            due_date: homeworkDueDate || null,
          }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({} as { detail?: string }))
          throw new Error(typeof data.detail === 'string' ? data.detail : 'Error creating homework')
        }
        toast.success('Homework posted!')
        setHomeworkTitle('')
        setHomeworkDesc('')
        setHomeworkDueDate('')
        setSelectedClassroomId('')
      })
    } catch (err) {
      console.error('Error:', err)
    } finally {
      setCreatingHomework(false)
    }
  }

  // ─── Render based on role ─────────────────────────────
  if (loading) {
    return (
      <ToolPageShell title="School System" description="Loading...">
        <div className="flex items-center justify-center py-12">
          <p className="text-gray-500">Loading school data...</p>
        </div>
      </ToolPageShell>
    )
  }

  if (error) {
    return (
      <ToolPageShell title="School System" description="Error">
        <div className="flex items-center justify-center py-12">
          <p className="text-red-500">{error}</p>
        </div>
      </ToolPageShell>
    )
  }

  if (role === 'none') {
    return (
      <ToolPageShell title="School System" description="No school affiliation">
        <div className="max-w-md mx-auto py-12">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold text-lg mb-4 text-gray-900 dark:text-white">Join a Classroom</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Enter the code provided by your teacher to join a classroom.
            </p>
            <Input
              type="text"
              placeholder="Join code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void joinClassroom()
                }
              }}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white mb-3 font-mono uppercase"
            />
            <Button
              onClick={() => void joinClassroom()}
              disabled={joining}
              className="w-full"
            >
              {joining ? 'Joining...' : 'Join Classroom'}
            </Button>
          </div>
        </div>
      </ToolPageShell>
    )
  }

  // Institution Admin Dashboard
  if (role === 'institution_admin') {
    return (
      <ToolPageShell title="Institution Dashboard" description={`Manage ${school?.name || 'your institution'}`}>
        {token && <div className="flex justify-end mb-4"><NotificationBell token={token} /></div>}
        
        <div className="space-y-6">
          {/* Institution Info */}
          <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
            <h2 className="font-semibold text-gray-900 dark:text-white">{school?.name}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {school?.institution_type || 'Institution'} · {school?.verification_status || 'pending'}
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Classrooms</p>
              <p className="text-2xl font-bold">{stats?.total_classrooms || 0}</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Teachers</p>
              <p className="text-2xl font-bold">{stats?.total_teachers || 0}</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Students</p>
              <p className="text-2xl font-bold">{stats?.total_students || 0}</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Pending</p>
              <p className="text-2xl font-bold">{stats?.pending_requests || 0}</p>
            </div>
          </div>

          {/* Pending Teachers */}
          {pendingTeachers.length > 0 && (
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
              <h3 className="font-semibold mb-3">Pending Teacher Requests</h3>
              <ul className="space-y-2">
                {pendingTeachers.map((teacher) => (
                  <li key={teacher.id} className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-2">
                    <div>
                      <p className="font-medium text-sm">{teacher.name || teacher.user_id}</p>
                      <p className="text-xs text-gray-500">{teacher.email}</p>
                    </div>
                    <Button size="sm" onClick={() => toast.info('Teacher approval - implement with schoolAPI')}>
                      Approve
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Classrooms */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">Classrooms</h3>
            {classrooms.length === 0 ? (
              <p className="text-sm text-gray-500">No classrooms yet</p>
            ) : (
              <ul className="space-y-2">
                {classrooms.map((c) => (
                  <li key={c.id} className="border-b border-gray-100 dark:border-gray-700 pb-2">
                    <p className="font-medium text-sm">{c.name}</p>
                    <p className="text-xs text-gray-500">
                      {c.grade || ''} {c.section ? `· Section ${c.section}` : ''} · {c.student_count || 0} students
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </ToolPageShell>
    )
  }

  // Teacher Dashboard
  if (role === 'teacher') {
    return (
      <ToolPageShell title="Teacher Dashboard" description={`Manage your classrooms at ${school?.name || 'your institution'}`}>
        {token && <div className="flex justify-end mb-4"><NotificationBell token={token} /></div>}
        
        <div className="space-y-6">
          {/* School Info */}
          <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-lg">
            <h2 className="font-semibold text-gray-900 dark:text-white">{school?.name}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {school?.institution_type || 'Institution'} · Approved Teacher
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">My Classrooms</p>
              <p className="text-2xl font-bold">{stats?.total_classrooms || 0}</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Total Students</p>
              <p className="text-2xl font-bold">{stats?.total_students || 0}</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Homework</p>
              <p className="text-2xl font-bold">{stats?.homework_count || 0}</p>
            </div>
          </div>

          {/* Create Classroom */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">Create Classroom</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
              <Input
                placeholder="Classroom name"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
              />
              <Input
                placeholder="Grade (e.g., 10)"
                value={classGrade}
                onChange={(e) => setClassGrade(e.target.value)}
              />
              <Input
                placeholder="Section (e.g., A)"
                value={classSection}
                onChange={(e) => setClassSection(e.target.value)}
              />
            </div>
            <Button onClick={createClassroom} disabled={creatingClassroom}>
              {creatingClassroom ? 'Creating...' : 'Create Classroom'}
            </Button>
          </div>

          {/* Classrooms */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">My Classrooms</h3>
            {classrooms.length === 0 ? (
              <p className="text-sm text-gray-500">No classrooms yet. Create one above!</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {classrooms.map((c) => (
                  <div key={c.id} className="p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                    <h4 className="font-semibold">{c.name}</h4>
                    <p className="text-sm text-gray-500">
                      {c.grade || ''} {c.section ? `· Section ${c.section}` : ''} · {c.student_count || 0} students
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Create Homework */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">Post Homework</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <Input
                placeholder="Homework title"
                value={homeworkTitle}
                onChange={(e) => setHomeworkTitle(e.target.value)}
              />
              <select
                value={selectedClassroomId}
                onChange={(e) => setSelectedClassroomId(e.target.value)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
              >
                <option value="">Select Classroom</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <textarea
              placeholder="Description"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white mb-3"
              rows={3}
              value={homeworkDesc}
              onChange={(e) => setHomeworkDesc(e.target.value)}
            />
            <Input
              type="date"
              value={homeworkDueDate}
              onChange={(e) => setHomeworkDueDate(e.target.value)}
              className="mb-3"
            />
            <Button onClick={createHomework} disabled={creatingHomework}>
              {creatingHomework ? 'Posting...' : 'Post Homework'}
            </Button>
          </div>

          {/* Homework */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">Homework</h3>
            {homework.length === 0 ? (
              <p className="text-sm text-gray-500">No homework posted yet.</p>
            ) : (
              <ul className="space-y-2">
                {homework.map((h) => (
                  <li key={h.id} className="border-b border-gray-100 dark:border-gray-700 pb-2">
                    <p className="font-medium text-sm">{h.title}</p>
                    <p className="text-xs text-gray-500">{h.description}</p>
                    {h.due_date && (
                      <p className="text-xs text-gray-400">Due: {new Date(h.due_date).toLocaleDateString()}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </ToolPageShell>
    )
  }

  // Student Dashboard
  if (role === 'student') {
    return (
      <ToolPageShell title="Student Dashboard" description={`Your classes at ${school?.name || 'your institution'}`}>
        {token && <div className="flex justify-end mb-4"><NotificationBell token={token} /></div>}
        
        <div className="space-y-6">
          {/* School Info */}
          {school && (
            <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
              <h2 className="font-semibold text-gray-900 dark:text-white">{school.name}</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {school.institution_type || 'Institution'}
              </p>
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Classrooms</p>
              <p className="text-2xl font-bold">{stats?.total_classrooms || 0}</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Homework</p>
              <p className="text-2xl font-bold">{stats?.homework_count || 0}</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500">Announcements</p>
              <p className="text-2xl font-bold">{stats?.announcement_count || 0}</p>
            </div>
          </div>

          {/* Join Classroom */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">Join Classroom</h3>
            <Input
              type="text"
              placeholder="Join code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void joinClassroom()
                }
              }}
              className="w-full mb-3 font-mono uppercase"
            />
            <Button onClick={() => void joinClassroom()} disabled={joining} className="w-full">
              {joining ? 'Joining...' : 'Join Classroom'}
            </Button>
          </div>

          {/* Classrooms */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">My Classrooms</h3>
            {classrooms.length === 0 ? (
              <p className="text-sm text-gray-500">No classrooms joined yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {classrooms.map((c) => (
                  <div key={c.id} className="p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                    <h4 className="font-semibold">{c.name}</h4>
                    <p className="text-sm text-gray-500">
                      {c.grade || ''} {c.section ? `· Section ${c.section}` : ''} · {c.student_count || 0} students
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Homework */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">Homework</h3>
            {homework.length === 0 ? (
              <p className="text-sm text-gray-500">No homework assigned yet.</p>
            ) : (
              <ul className="space-y-2">
                {homework.map((h) => (
                  <li key={h.id} className="border-b border-gray-100 dark:border-gray-700 pb-2">
                    <p className="font-medium text-sm">{h.title}</p>
                    <p className="text-xs text-gray-500">{h.description}</p>
                    {h.due_date && (
                      <p className="text-xs text-gray-400">Due: {new Date(h.due_date).toLocaleDateString()}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Announcements */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold mb-3">Announcements</h3>
            {announcements.length === 0 ? (
              <p className="text-sm text-gray-500">No announcements yet.</p>
            ) : (
              <ul className="space-y-2">
                {announcements.map((a) => (
                  <li key={a.id} className="border-b border-gray-100 dark:border-gray-700 pb-2">
                    <p className="font-medium text-sm">{a.title}</p>
                    <p className="text-xs text-gray-500">{a.content}</p>
                    {a.classroom_name && (
                      <p className="text-xs text-gray-400">{a.classroom_name}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </ToolPageShell>
    )
  }

  return null
}

export default function SchoolPage() {
  return (
    <SchoolProvider>
      <SchoolPageContent />
    </SchoolProvider>
  )
}
