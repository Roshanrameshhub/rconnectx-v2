'use client'

import { useCallback, useEffect, useState } from 'react'
import { AdminShell } from '@/components/layout/admin-shell'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { adminAPI, getErrorMessage } from '@/services/api'
import { toast } from 'sonner'

interface AdminSchool {
  id: string
  name: string
  address: string | null
  verification_status: string
  admin_id: string | null
  created_at: string | null
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'approved':
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
    case 'rejected':
      return 'bg-rose-500/15 text-rose-400 border-rose-500/30'
    default:
      return 'bg-amber-500/15 text-amber-400 border-amber-500/30'
  }
}

export default function AdminSchoolsPage() {
  const [schools, setSchools] = useState<AdminSchool[]>([])
  const [loading, setLoading] = useState(true)
  const [actionId, setActionId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await adminAPI.schools()
      setSchools(data.schools ?? [])
    } catch {
      setSchools([])
      toast.error('Failed to load schools')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const approve = async (id: string) => {
    setActionId(id)
    try {
      await adminAPI.approveSchool(id)
      toast.success('School approved successfully')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActionId(null)
    }
  }

  const reject = async (id: string) => {
    setActionId(id)
    try {
      await adminAPI.rejectSchool(id)
      toast.success('School rejected successfully')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActionId(null)
    }
  }

  return (
    <AdminShell title="Schools">
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 overflow-hidden">
        {loading && <p className="p-4 text-sm text-slate-400">Loading schools...</p>}
        {!loading && schools.length === 0 && (
          <p className="p-4 text-sm text-slate-400">No schools registered yet.</p>
        )}
        {!loading && schools.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow className="border-slate-800 hover:bg-transparent">
                <TableHead className="text-slate-400">Name</TableHead>
                <TableHead className="text-slate-400">Address</TableHead>
                <TableHead className="text-slate-400">Status</TableHead>
                <TableHead className="text-slate-400">Created</TableHead>
                <TableHead className="text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schools.map((school) => {
                const isPending = school.verification_status === 'pending'
                const busy = actionId === school.id
                return (
                  <TableRow key={school.id} className="border-slate-800">
                    <TableCell className="font-medium text-white">{school.name}</TableCell>
                    <TableCell className="text-slate-400 max-w-xs truncate">
                      {school.address || '—'}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs capitalize ${statusBadgeClass(school.verification_status)}`}
                      >
                        {school.verification_status}
                      </span>
                    </TableCell>
                    <TableCell className="text-slate-400 text-sm">
                      {school.created_at
                        ? new Date(school.created_at).toLocaleDateString()
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {isPending ? (
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => void approve(school.id)}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-slate-700"
                            disabled={busy}
                            onClick={() => void reject(school.id)}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </AdminShell>
  )
}
