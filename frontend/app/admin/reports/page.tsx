'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AdminShell } from '@/components/layout/admin-shell'
import { Button } from '@/components/ui/button'
import { adminAPI, getErrorMessage } from '@/services/api'
import { REPORT_REASON_LABELS } from '@/lib/constants/report-reasons'
import { toast } from 'sonner'
import { AlertTriangle, Flag, ExternalLink } from 'lucide-react'

interface ReporterInfo {
  id: string
  name: string
}

interface ReportGroup {
  target_type: string
  target_id: string
  reported_user_id?: string
  reported_user_name?: string
  content_preview?: string
  reasons: string[]
  report_count: number
  reporters: ReporterInfo[]
  is_high_priority: boolean
  status: string
  latest_report_at: string
  report_ids: string[]
}

const TABS = [
  { id: 'post', label: 'Reported Posts' },
  { id: 'comment', label: 'Reported Comments' },
  { id: 'profile', label: 'Reported Profiles' },
] as const

function formatType(type: string) {
  if (type === 'ecosystem_post') return 'Ecosystem Post'
  return type.charAt(0).toUpperCase() + type.slice(1)
}

export default function AdminReportsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('post')
  const [groups, setGroups] = useState<ReportGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [actingKey, setActingKey] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await adminAPI.reports({ type: tab })
      setGroups(data.groups ?? [])
    } catch {
      setGroups([])
      toast.error('Failed to load reports')
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    void load()
  }, [load])

  const act = async (group: ReportGroup, action: string, note?: string) => {
    const key = `${group.target_type}-${group.target_id}-${action}`
    setActingKey(key)
    try {
      const { data } = await adminAPI.moderateReport({
        target_type: group.target_type,
        target_id: group.target_id,
        action,
        note,
      })
      toast.success(data.message || 'Action completed')
      void load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActingKey((current) => (current === key ? null : current))
    }
  }

  const confirmAndAct = async (group: ReportGroup, action: string) => {
    if (action === 'remove_post') {
      const ok = window.confirm('Remove this post and resolve all associated reports? This cannot be undone.')
      if (!ok) return
      await act(group, action, 'Post removed by admin from reports page')
      return
    }
    if (action === 'delete_comment') {
      const ok = window.confirm('Delete this comment and resolve all associated reports? This cannot be undone.')
      if (!ok) return
      await act(group, action, 'Comment deleted by admin from reports page')
      return
    }
    if (action === 'ignore') {
      const ok = window.confirm('Ignore this report group and mark as resolved?')
      if (!ok) return
      await act(group, action, 'Report group ignored by admin')
      return
    }
    if (action === 'warn') {
      const message =
        window.prompt(
          'Enter a warning message for the user:',
          'Your content has been flagged by our moderation team. Please review our community guidelines.'
        ) || undefined
      if (message === '') return
      await act(group, action, message)
      return
    }
    if (action === 'suspend') {
      const duration = window.prompt(
        'Suspend user for how long? Enter one of: 24h, 7d, 30d, permanent',
        '24h'
      )
      if (!duration) return
      await act(group, action, `Suspended via reports page — duration: ${duration}`)
      return
    }
    if (action === 'ban') {
      const ok = window.confirm(
        'Ban this user? This will also suspend the account. Use cautiously and only for severe violations.'
      )
      if (!ok) return
      await act(group, action, 'User banned via reports page')
      return
    }
    await act(group, action)
  }

  const resolveAllReportsWithoutContentRemoval = async (group: ReportGroup) => {
    const ok = window.confirm(
      'Resolve all underlying reports for this item without removing content? This will clear it from the queue.'
    )
    if (!ok) return
    try {
      await Promise.all(
        group.report_ids.map((id) =>
          adminAPI.resolveReport(String(id), {
            resolution_note: 'Manually resolved from reports page',
            remove_content: false,
          })
        )
      )
      toast.success('Reports resolved')
      void load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const postActions = (group: ReportGroup) => (
    <div className="flex flex-wrap gap-2 mt-4">
      <Button
        size="sm"
        variant="destructive"
        onClick={() => void confirmAndAct(group, 'remove_post')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Remove Post
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void confirmAndAct(group, 'ignore')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Ignore Report
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void confirmAndAct(group, 'warn')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Warn User
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void confirmAndAct(group, 'suspend')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Suspend User
      </Button>
      {group.reported_user_id && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => void confirmAndAct(group, 'ban')}
          disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
        >
          Ban User
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => void resolveAllReportsWithoutContentRemoval(group)}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Delete Report
      </Button>
    </div>
  )

  const commentActions = (group: ReportGroup) => (
    <div className="flex flex-wrap gap-2 mt-4">
      <Button
        size="sm"
        variant="destructive"
        onClick={() => void confirmAndAct(group, 'delete_comment')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Delete Comment
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void confirmAndAct(group, 'ignore')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Ignore Report
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void confirmAndAct(group, 'warn')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Warn User
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void confirmAndAct(group, 'suspend')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Suspend User
      </Button>
      {group.reported_user_id && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => void confirmAndAct(group, 'ban')}
          disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
        >
          Ban User
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => void resolveAllReportsWithoutContentRemoval(group)}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Delete Report
      </Button>
    </div>
  )

  const profileActions = (group: ReportGroup) => (
    <div className="flex flex-wrap gap-2 mt-4">
      <Button
        size="sm"
        variant="outline"
        onClick={() => void confirmAndAct(group, 'warn')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Warn User
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void confirmAndAct(group, 'suspend')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Suspend User
      </Button>
      <Button
        size="sm"
        variant="destructive"
        onClick={() => void confirmAndAct(group, 'ban')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Ban User
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => void confirmAndAct(group, 'ignore')}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Ignore Report
      </Button>
      {group.reported_user_id && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => void adminAPI.reactivateUser(String(group.reported_user_id))}
        >
          Unsuspend User
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => void resolveAllReportsWithoutContentRemoval(group)}
        disabled={actingKey?.startsWith(`${group.target_type}-${group.target_id}`)}
      >
        Delete Report
      </Button>
    </div>
  )

  return (
    <AdminShell title="Reports">
      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tab === t.id ? 'default' : 'outline'}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {loading ? (
        <p className="text-slate-400 text-sm">Loading reports...</p>
      ) : groups.length === 0 ? (
        <p className="text-slate-400 text-sm">No active reports in this category.</p>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div
              key={`${group.target_type}-${group.target_id}`}
              className={`rounded-lg border p-4 ${
                group.is_high_priority
                  ? 'border-amber-500/50 bg-amber-500/5'
                  : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Flag className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="font-medium text-white">
                      {formatType(group.target_type)} · Reports: {group.report_count}
                    </span>
                    {group.is_high_priority && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                        <AlertTriangle className="w-3 h-3" />
                        High Priority
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-400">
                    Reasons:{' '}
                    {group.reasons.map((r) => REPORT_REASON_LABELS[r] || r).join(', ')}
                  </p>
                  <p className="text-sm text-slate-400">
                    Reporters:{' '}
                    {group.reporters.map((r) => r.name).join(', ')}
                  </p>
                  {group.reported_user_name && (
                    <p className="text-sm text-slate-400">
                      Reported user: {group.reported_user_name}
                    </p>
                  )}
                  {group.content_preview && (
                    <p className="text-sm text-slate-300 mt-2 line-clamp-3 border-l-2 border-slate-700 pl-3">
                      {group.content_preview}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 mt-1">
                    Last reported {new Date(group.latest_report_at).toLocaleString()}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2 text-xs text-slate-400">
                    {(group.target_type === 'post' || group.target_type === 'ecosystem_post') && (
                      <Link
                        href={`/posts/${group.target_id}`}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <ExternalLink className="w-3 h-3" />
                        View Post
                      </Link>
                    )}
                    {group.reported_user_id && (
                      <Link
                        href={`/users/${group.reported_user_id}`}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <ExternalLink className="w-3 h-3" />
                        View Reported User
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {tab === 'post' && postActions(group)}
              {tab === 'comment' && commentActions(group)}
              {tab === 'profile' && profileActions(group)}
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  )
}
