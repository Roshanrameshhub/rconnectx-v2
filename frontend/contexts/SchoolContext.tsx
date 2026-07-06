'use client'

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import { useAuthStore } from '@/lib/store'
import { getApiBaseUrl } from '@/lib/config/api'
import { toast } from 'sonner'

// Types matching backend dashboard API
export interface School {
  id: string
  name: string
  institution_type?: string
  verification_status?: string
}

export interface Classroom {
  id: string
  name: string
  grade?: string
  section?: string
  student_count?: number
  status?: string
  created_at?: string
}

export interface Homework {
  id: string
  title: string
  description?: string
  due_date?: string
  classroom_name?: string
  created_at?: string
  viewed?: boolean
}

export interface Announcement {
  id: string
  title: string
  content?: string
  classroom_name?: string
  teacher_id?: string
  created_at?: string
}

export interface TeacherMembership {
  id: string
  user_id: string
  name?: string
  email?: string
  role?: string
  requested_at?: string
  joined_at?: string
}

export interface AcademicYear {
  id: string
  name: string
  is_current: boolean
  is_archived: boolean
}

export interface Subject {
  id: string
  name: string
  code: string
}

export interface AuditLog {
  id: string
  action: string
  entity: string
  created_at?: string
  label?: string
}

export interface DashboardData {
  role: 'institution_admin' | 'teacher' | 'student' | 'none'
  school?: {
    id: string
    name: string
    institution_type?: string
  }
  membership?: {
    id: string
    role: string
    status: string
  }
  stats?: {
    total_classrooms?: number
    total_teachers?: number
    pending_requests?: number
    total_students?: number
    homework_count?: number
    announcement_count?: number
  }
  classrooms?: Classroom[]
  homework?: Homework[]
  announcements?: Announcement[]
  pending_teachers?: TeacherMembership[]
  approved_teachers?: TeacherMembership[]
  academic_years?: AcademicYear[]
  subjects?: Subject[]
  audit_logs?: AuditLog[]
}

interface SchoolContextValue {
  role: 'institution_admin' | 'teacher' | 'student' | 'none'
  school: School | null
  membership: any
  classrooms: Classroom[]
  homework: Homework[]
  announcements: Announcement[]
  pendingTeachers: TeacherMembership[]
  approvedTeachers: TeacherMembership[]
  academicYears: AcademicYear[]
  subjects: Subject[]
  auditLogs: AuditLog[]
  stats: DashboardData['stats']
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  mutate: (mutation: () => Promise<void>) => Promise<void>
}

const SchoolContext = createContext<SchoolContextValue | undefined>(undefined)

export function SchoolProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const token = useAuthStore((s) => s.token)
  const baseUrl = getApiBaseUrl()

  const refresh = useCallback(async () => {
    if (!token) {
      setData(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`${baseUrl}/schools/dashboard/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        throw new Error(`Failed to fetch dashboard: ${res.status}`)
      }

      const dashboardData = await res.json()
      setData(dashboardData)
    } catch (err) {
      console.error('Error fetching school dashboard:', err)
      setError(err instanceof Error ? err.message : 'Failed to load school data')
      toast.error('Failed to load school data')
    } finally {
      setLoading(false)
    }
  }, [token, baseUrl])

  const mutate = useCallback(async (mutation: () => Promise<void>) => {
    try {
      await mutation()
      await refresh()
    } catch (err) {
      console.error('Mutation failed:', err)
      toast.error(err instanceof Error ? err.message : 'Operation failed')
      throw err
    }
  }, [refresh])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const value: SchoolContextValue = {
    role: data?.role || 'none',
    school: data?.school || null,
    membership: data?.membership || null,
    classrooms: data?.classrooms || [],
    homework: data?.homework || [],
    announcements: data?.announcements || [],
    pendingTeachers: data?.pending_teachers || [],
    approvedTeachers: data?.approved_teachers || [],
    academicYears: data?.academic_years || [],
    subjects: data?.subjects || [],
    auditLogs: data?.audit_logs || [],
    stats: data?.stats,
    loading,
    error,
    refresh,
    mutate,
  }

  return <SchoolContext.Provider value={value}>{children}</SchoolContext.Provider>
}

export function useSchoolContext() {
  const context = useContext(SchoolContext)
  if (context === undefined) {
    throw new Error('useSchoolContext must be used within a SchoolProvider')
  }
  return context
}
