'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { schoolAPI, type SchoolNotification } from '@/lib/school/api'

export function NotificationBell({ token }: { token: string }) {
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<SchoolNotification[]>([])
  const [loading, setLoading] = useState(false)

  const refreshCount = useCallback(async () => {
    const res = await schoolAPI.getUnreadCount(token)
    if (res.ok) setCount(res.data.unread_count)
  }, [token])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await schoolAPI.getNotifications(token)
      if (res.ok) setItems(res.data.notifications || [])
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void refreshCount()
    const t = setInterval(() => void refreshCount(), 60000)
    return () => clearInterval(t)
  }, [refreshCount])

  const openPanel = async () => {
    setOpen(true)
    await load()
  }

  const markAll = async () => {
    const res = await schoolAPI.markAllNotificationsRead(token)
    if (res.ok) {
      toast.success('All notifications marked read')
      setCount(0)
      await load()
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => void openPanel()}
        className="relative px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm font-medium"
      >
        Notifications
        {count > 0 && (
          <Badge className="absolute -top-1 -right-1 h-5 min-w-5 px-1 flex items-center justify-center text-xs">
            {count > 99 ? '99+' : count}
          </Badge>
        )}
      </button>
    )
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Notifications</h3>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => void markAll()}>Mark all read</Button>
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Close</Button>
        </div>
      </div>
      {loading ? (
        <Skeleton className="h-24 w-full" />
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-500">No notifications.</p>
      ) : (
        <ul className="space-y-2 max-h-64 overflow-y-auto">
          {items.map((n) => (
            <li key={n.id} className={`p-3 rounded-lg text-sm ${n.is_read ? 'bg-gray-50 dark:bg-gray-900' : 'bg-blue-50 dark:bg-blue-950/30'}`}>
              <p className="font-medium">{n.title}</p>
              <p className="text-gray-600">{n.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
