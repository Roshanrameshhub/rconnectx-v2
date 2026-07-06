'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuthStore } from '@/lib/store'
import { ToolPageShell } from '@/components/layout/tool-page-shell'
import { schoolAPI, type SchoolContext } from '@/lib/school/api'
import { InstitutionAdminView } from '@/components/school/institution-admin-view'
import { TeacherView } from '@/components/school/teacher-view'
import { StudentView } from '@/components/school/student-view'
import { NotificationBell } from '@/components/school/notification-bell'

type Portal = 'institution' | 'teacher' | 'student'

export default function SchoolPage() {
  const token = useAuthStore((s) => s.token)
  const [context, setContext] = useState<SchoolContext | null>(null)
  const [portal, setPortal] = useState<Portal>('student')
  const [initialized, setInitialized] = useState(false)
  const [loading, setLoading] = useState(true)

  const loadContext = useCallback(async () => {
    if (!token) {
      setContext(null)
      setLoading(false)
      return
    }
    setLoading(true)
    const res = await schoolAPI.getContext(token)
    if (res.ok) {
      setContext(res.data)
      if (!initialized) {
        if (res.data.is_institution_admin) setPortal('institution')
        else if (res.data.is_approved_teacher) setPortal('teacher')
        else setPortal('student')
        setInitialized(true)
      }
    }
    setLoading(false)
  }, [token, initialized])

  useEffect(() => {
    void loadContext()
  }, [loadContext])

  const portals: { id: Portal; label: string; show: boolean }[] = [
    { id: 'institution', label: 'Institution Admin', show: Boolean(context?.is_institution_admin) },
    { id: 'teacher', label: 'Teacher', show: true },
    { id: 'student', label: 'Student', show: true },
  ]

  return (
    <ToolPageShell
      title="School ERP"
      description="Institution management, teacher workspace, and student learning portal"
    >
      {!token ? (
        <div className="text-center py-12 space-y-4">
          <p className="text-gray-600 dark:text-gray-400">Sign in to access the School ERP.</p>
          <Link href="/login" className="text-blue-600 hover:underline">
            Go to Login
          </Link>
        </div>
      ) : loading ? (
        <p className="text-sm text-gray-500">Loading school context…</p>
      ) : (
        <div>
          <div className="flex justify-end mb-4">
            <NotificationBell token={token} />
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {portals.filter((p) => p.show).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPortal(p.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  portal === p.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {portal === 'institution' && context?.is_institution_admin && (
            <InstitutionAdminView token={token} context={context} onRefresh={loadContext} />
          )}

          {portal === 'teacher' && context && (
            <TeacherView token={token} context={context} onRefresh={loadContext} />
          )}

          {portal === 'student' && <StudentView token={token} />}
        </div>
      )}
    </ToolPageShell>
  )
}
