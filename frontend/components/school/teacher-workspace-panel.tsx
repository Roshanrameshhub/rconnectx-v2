'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SubjectSelector } from '@/components/school/school-erp-panels'
import {
  useSchoolClassrooms,
  useSchoolHomework,
  useSchoolMutations,
  isSchoolVerified,
} from '@/lib/hooks/use-school'
import type { SchoolSummary } from '@/lib/school/api'

interface TeacherWorkspacePanelProps {
  token: string
  schools: SchoolSummary[]
  teachingClassrooms: { id: string; name: string; join_code: string; school_id?: string }[]
  onRefresh: () => Promise<void>
}

export function TeacherWorkspacePanel({
  token,
  schools,
  teachingClassrooms,
  onRefresh,
}: TeacherWorkspacePanelProps) {
  const [activeSchool, setActiveSchool] = useState<SchoolSummary | null>(schools[0] ?? null)
  const [className, setClassName] = useState('')
  const [classGrade, setClassGrade] = useState('')
  const [classSection, setClassSection] = useState('')
  const [hwTitle, setHwTitle] = useState('')
  const [hwDesc, setHwDesc] = useState('')
  const [hwDue, setHwDue] = useState('')
  const [hwClassroomId, setHwClassroomId] = useState('')
  const [hwSubjectId, setHwSubjectId] = useState('')

  const schoolId = activeSchool?.id ?? null
  const { data: classrooms = [], refetch: refetchClassrooms } = useSchoolClassrooms(schoolId)
  const { data: homework = [], refetch: refetchHomework } = useSchoolHomework(schoolId)
  const { createClassroom, createHomework } = useSchoolMutations()

  const verified = isSchoolVerified(activeSchool)
  const myClassrooms = classrooms.length > 0 ? classrooms : teachingClassrooms.filter(
    (c) => !schoolId || c.school_id === schoolId
  )

  const handleCreateClassroom = async () => {
    if (!schoolId || !className.trim()) {
      toast.error('Enter a classroom name')
      return
    }
    try {
      await createClassroom.mutateAsync({
        schoolId,
        name: className.trim(),
        grade: classGrade,
        section: classSection,
      })
      toast.success('Classroom created')
      setClassName('')
      setClassGrade('')
      setClassSection('')
      await refetchClassrooms()
      await onRefresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to create classroom')
    }
  }

  const handlePostHomework = async () => {
    if (!hwTitle.trim() || !hwClassroomId) {
      toast.error('Title and classroom required')
      return
    }
    try {
      await createHomework.mutateAsync({
        title: hwTitle.trim(),
        description: hwDesc.trim(),
        classroom_id: hwClassroomId,
        due_date: hwDue || null,
        ...(hwSubjectId ? { subject_id: hwSubjectId } : {}),
      })
      toast.success('Homework posted')
      setHwTitle('')
      setHwDesc('')
      setHwDue('')
      setHwClassroomId('')
      setHwSubjectId('')
      await refetchHomework()
      await onRefresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to post homework')
    }
  }

  if (schools.length === 0) return null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {schools.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveSchool(s)}
            className={`px-3 py-1.5 rounded-lg text-sm ${
              activeSchool?.id === s.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      {!verified && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          This institution is awaiting Super Admin verification. Classroom creation is disabled until verified.
        </div>
      )}

      {verified && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold text-sm mb-3 text-gray-900 dark:text-white">Create Classroom</h3>
            <div className="space-y-2">
              <Input placeholder="Classroom name" value={className} onChange={(e) => setClassName(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Grade" value={classGrade} onChange={(e) => setClassGrade(e.target.value)} />
                <Input placeholder="Section" value={classSection} onChange={(e) => setClassSection(e.target.value)} />
              </div>
              <Button size="sm" onClick={() => void handleCreateClassroom()} disabled={createClassroom.isPending}>
                {createClassroom.isPending ? 'Creating...' : 'Create Classroom'}
              </Button>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold text-sm mb-3 text-gray-900 dark:text-white">Post Homework</h3>
            <div className="space-y-2">
              <Input placeholder="Title" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} />
              <select
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 text-sm"
                value={hwClassroomId}
                onChange={(e) => setHwClassroomId(e.target.value)}
              >
                <option value="">Select classroom</option>
                {myClassrooms.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {schoolId && (
                <SubjectSelector token={token} schoolId={schoolId} value={hwSubjectId} onChange={setHwSubjectId} />
              )}
              <Input type="date" value={hwDue} onChange={(e) => setHwDue(e.target.value)} />
              <textarea
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 text-sm"
                placeholder="Description"
                rows={2}
                value={hwDesc}
                onChange={(e) => setHwDesc(e.target.value)}
              />
              <Button size="sm" onClick={() => void handlePostHomework()} disabled={createHomework.isPending}>
                {createHomework.isPending ? 'Posting...' : 'Post Homework'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold text-sm mb-2">My Classrooms ({myClassrooms.length})</h3>
        {myClassrooms.length === 0 ? (
          <p className="text-sm text-gray-500">No classrooms yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {myClassrooms.map((c) => (
              <li key={c.id} className="flex justify-between gap-2 text-gray-700 dark:text-gray-300">
                <span>{c.name}</span>
                <span className="font-mono text-xs text-gray-500">{c.join_code}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {homework.length > 0 && (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-sm mb-2">Recent Homework</h3>
          <ul className="space-y-2 text-sm">
            {homework.slice(0, 5).map((h) => (
              <li key={h.id} className="text-gray-700 dark:text-gray-300">
                {h.title}
                {h.due_date && (
                  <span className="text-xs text-gray-400 ml-2">
                    Due {new Date(h.due_date).toLocaleDateString()}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
