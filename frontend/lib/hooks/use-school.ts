'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiBaseUrl } from '@/lib/config/api'
import { useAuthStore } from '@/lib/store'
import { schoolAPI, type SchoolContext, type SchoolSummary } from '@/lib/school/api'

type ClassroomItem = {
  id: string
  name: string
  grade?: string
  section?: string
  join_code: string
  teacher_id: string
  school_id?: string
  student_count?: number
  status?: string
}

type HomeworkItem = {
  id: string
  title: string
  description?: string
  due_date?: string | null
  classroom_id: string
}

async function authedFetch<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const base = getApiBaseUrl()
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  })
  const data = (await res.json().catch(() => ({}))) as T & { detail?: string }
  if (!res.ok) throw new Error(data.detail || 'Request failed')
  return data
}

export function isSchoolVerified(school?: SchoolSummary | null): boolean {
  return (school?.verification_status || '').toLowerCase() === 'approved' || (school?.verification_status || '').toLowerCase() === 'verified'
}

export function useSchoolContext() {
  const token = useAuthStore((s) => s.token)
  return useQuery<SchoolContext>({
    queryKey: ['school-context', token],
    enabled: Boolean(token),
    queryFn: async () => {
      const res = await schoolAPI.getContext(token!)
      if (!res.ok) throw new Error('Could not load school context')
      return res.data
    },
    staleTime: 20_000,
  })
}

export function useSchoolClassrooms(schoolId?: string | null) {
  const token = useAuthStore((s) => s.token)
  return useQuery<ClassroomItem[]>({
    queryKey: ['school-classrooms', token, schoolId],
    enabled: Boolean(token && schoolId),
    queryFn: async () => {
      const data = await authedFetch<{ classrooms: ClassroomItem[] }>(
        token!,
        `/schools/${schoolId}/classrooms`
      )
      return data.classrooms || []
    },
  })
}

export function useSchoolHomework(schoolId?: string | null) {
  const token = useAuthStore((s) => s.token)
  return useQuery<HomeworkItem[]>({
    queryKey: ['school-homework', token, schoolId],
    enabled: Boolean(token && schoolId),
    queryFn: async () => {
      const data = await authedFetch<{ homework: HomeworkItem[] }>(
        token!,
        `/schools/${schoolId}/homework`
      )
      return data.homework || []
    },
  })
}

export function useSchoolMutations() {
  const token = useAuthStore((s) => s.token)
  const qc = useQueryClient()

  const createClassroom = useMutation({
    mutationFn: async (payload: { schoolId: string; name: string; grade?: string; section?: string }) => {
      if (!token) throw new Error('Not authenticated')
      return authedFetch(
        token,
        `/schools/${payload.schoolId}/classrooms/create`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: payload.name,
            grade: payload.grade || '',
            section: payload.section || '',
          }),
        }
      )
    },
    onSuccess: async (_, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['school-classrooms', token, vars.schoolId] }),
        qc.invalidateQueries({ queryKey: ['school-context', token] }),
      ])
    },
  })

  const createHomework = useMutation({
    mutationFn: async (payload: {
      title: string
      description?: string
      classroom_id: string
      due_date?: string | null
      subject_id?: string
    }) => {
      if (!token) throw new Error('Not authenticated')
      return authedFetch(token, '/schools/homework/create', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['school-homework'] }),
        qc.invalidateQueries({ queryKey: ['school-context', token] }),
      ])
    },
  })

  return { createClassroom, createHomework }
}
