import { getApiBaseUrl } from '@/lib/config/api'

export interface SchoolSummary {
  id: string
  name: string
  address?: string
  verification_status?: string
  created_at?: string
  admin_id?: string
  is_admin?: boolean
  membership_status?: string | null
}

export interface TeacherMembership {
  id: string
  school_id: string
  user_id: string
  status: string
  joined_at?: string | null
  approved_by?: string | null
  user?: { id: string; name: string; email: string; role: string }
  school?: SchoolSummary
}

export interface ClassroomSummary {
  id: string
  name: string
  grade?: string
  section?: string
  join_code: string
  teacher_id: string
  school_id?: string
  student_count?: number
  joined_at?: string
  is_owner?: boolean
  status?: string
  academic_year_id?: string | null
}

export interface HomeworkSummary {
  id: string
  title: string
  description?: string
  due_date?: string | null
  classroom_id: string
  school_id?: string | null
  teacher_id: string
  created_by?: string | null
  created_at?: string
}

export interface SchoolContext {
  admin_schools: SchoolSummary[]
  teacher_schools: SchoolSummary[]
  pending_teacher_requests: TeacherMembership[]
  teaching_classrooms: ClassroomSummary[]
  student_classrooms: ClassroomSummary[]
  is_institution_admin: boolean
  is_approved_teacher: boolean
  is_student: boolean
}

export interface AcademicYear {
  id: string
  school_id: string
  name: string
  is_current: boolean
  is_archived: boolean
  created_at?: string
}

export interface Subject {
  id: string
  school_id: string
  name: string
  code: string
  created_at?: string
}

export interface SchoolNotification {
  id: string
  school_id: string
  notification_type: string
  title: string
  message: string
  metadata?: Record<string, unknown>
  is_read: boolean
  created_at?: string
}

export interface AuditLogEntry {
  id: string
  school_id: string
  user_id: string
  action: string
  entity: string
  entity_id?: string | null
  metadata?: Record<string, unknown>
  created_at?: string
  label?: string
}

export interface InstitutionAnalytics {
  total_teachers: number
  pending_requests: number
  total_students: number
  total_classrooms: number
  attendance_today: number
  homework_created_today: number
  assignments_pending: number
}

export interface TeacherAnalytics {
  my_classrooms: number
  my_students: number
  homework_pending: number
  attendance_rate: number
  recent_activity: AuditLogEntry[]
}

export interface StudentAnalytics {
  homework_today: number
  upcoming_assignments: number
  attendance_percentage: number
  recent_announcements: { id: string; title: string; created_at?: string }[]
}

async function schoolFetch<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const baseUrl = getApiBaseUrl()
  const res = await fetch(`${baseUrl}/schools${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  })
  const data = (await res.json().catch(() => ({}))) as T
  return { ok: res.ok, status: res.status, data }
}

export const schoolAPI = {
  getContext: (token: string) => schoolFetch<SchoolContext>('/me/context', token),
  searchSchools: (token: string, q: string) =>
    schoolFetch<{ schools: SchoolSummary[] }>(`/search?q=${encodeURIComponent(q)}`, token),
  requestTeacher: (token: string, schoolId: string) =>
    schoolFetch<{ message: string }>(`/${schoolId}/teachers/request`, token, { method: 'POST' }),
  listTeacherRequests: (token: string, schoolId: string) =>
    schoolFetch<{ requests: TeacherMembership[] }>(`/${schoolId}/teachers/requests`, token),
  approveTeacher: (token: string, schoolId: string, userId: string) =>
    schoolFetch<{ message: string }>(`/${schoolId}/teachers/${userId}/approve`, token, { method: 'POST' }),
  rejectTeacher: (token: string, schoolId: string, userId: string) =>
    schoolFetch<{ message: string }>(`/${schoolId}/teachers/${userId}/reject`, token, { method: 'POST' }),
  removeTeacher: (token: string, schoolId: string, userId: string) =>
    schoolFetch<{ message: string }>(`/${schoolId}/teachers/${userId}`, token, { method: 'DELETE' }),
  listTeachers: (token: string, schoolId: string) =>
    schoolFetch<{ teachers: TeacherMembership[] }>(`/${schoolId}/teachers`, token),
  getStudentHomework: (token: string) =>
    schoolFetch<{ homework: HomeworkSummary[] }>('/my-classrooms/homework', token),
  getTeachingClassrooms: (token: string) =>
    schoolFetch<{ classrooms: ClassroomSummary[] }>('/my-teaching-classrooms', token),

  // ERP
  getNotifications: (token: string, page = 1) =>
    schoolFetch<{ notifications: SchoolNotification[]; total: number }>(
      `/notifications?page=${page}`,
      token
    ),
  getUnreadCount: (token: string) =>
    schoolFetch<{ unread_count: number }>('/notifications/unread-count', token),
  markAllNotificationsRead: (token: string) =>
    schoolFetch<{ marked: number }>('/notifications/mark-all-read', token, { method: 'POST' }),
  markNotificationRead: (token: string, id: string) =>
    schoolFetch<{ message: string }>(`/notifications/${id}/read`, token, { method: 'POST' }),
  getAuditLogs: (token: string, schoolId: string, page = 1, action?: string) => {
    const params = new URLSearchParams({ page: String(page) })
    if (action) params.set('action', action)
    return schoolFetch<{ audit_logs: AuditLogEntry[]; total: number }>(
      `/${schoolId}/audit-logs?${params}`,
      token
    )
  },
  getActivityTimeline: (token: string, schoolId: string) =>
    schoolFetch<{ activities: AuditLogEntry[] }>(`/${schoolId}/activity`, token),
  getInstitutionAnalytics: (token: string, schoolId: string) =>
    schoolFetch<InstitutionAnalytics>(`/${schoolId}/analytics/institution`, token),
  getTeacherAnalytics: (token: string) =>
    schoolFetch<TeacherAnalytics>('/analytics/teacher', token),
  getStudentAnalytics: (token: string) =>
    schoolFetch<StudentAnalytics>('/analytics/student', token),
  transferClassroom: (token: string, classroomId: string, newTeacherId: string) =>
    schoolFetch<{ message: string }>(`/classrooms/${classroomId}/transfer`, token, {
      method: 'POST',
      body: JSON.stringify({ new_teacher_id: newTeacherId }),
    }),
  archiveClassroom: (token: string, classroomId: string) =>
    schoolFetch<{ message: string }>(`/classrooms/${classroomId}/archive`, token, { method: 'POST' }),
  restoreClassroom: (token: string, classroomId: string) =>
    schoolFetch<{ message: string }>(`/classrooms/${classroomId}/restore`, token, { method: 'POST' }),
  listAcademicYears: (token: string, schoolId: string) =>
    schoolFetch<{ academic_years: AcademicYear[] }>(`/${schoolId}/academic-years`, token),
  createAcademicYear: (token: string, schoolId: string, name: string, isCurrent = false) =>
    schoolFetch<{ academic_year: AcademicYear }>(`/${schoolId}/academic-years`, token, {
      method: 'POST',
      body: JSON.stringify({ name, is_current: isCurrent }),
    }),
  listSubjects: (token: string, schoolId: string, q = '') =>
    schoolFetch<{ subjects: Subject[] }>(`/${schoolId}/subjects?q=${encodeURIComponent(q)}`, token),
  createSubject: (token: string, schoolId: string, name: string, code: string) =>
    schoolFetch<{ subject: Subject }>(`/${schoolId}/subjects`, token, {
      method: 'POST',
      body: JSON.stringify({ name, code }),
    }),
  assignClassroomSubjects: (token: string, classroomId: string, subjectIds: string[]) =>
    schoolFetch<{ message: string }>(`/classrooms/${classroomId}/subjects`, token, {
      method: 'POST',
      body: JSON.stringify({ subject_ids: subjectIds }),
    }),
  searchEntities: (token: string, schoolId: string, q: string, entity = 'all', page = 1) =>
    schoolFetch<{ results: Record<string, unknown[]> }>(
      `/${schoolId}/search?q=${encodeURIComponent(q)}&entity=${entity}&page=${page}`,
      token
    ),
}
