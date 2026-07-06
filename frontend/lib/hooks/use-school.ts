'use client'

import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/lib/store'
import { schoolAPI, type SchoolContext, type SchoolSummary, isSchoolVerified } from '@/lib/school/api'

export { isSchoolVerified }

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

export function useInstitutionSchool(): SchoolSummary | null {
  const { data } = useSchoolContext()
  return data?.admin_schools[0] ?? null
}
