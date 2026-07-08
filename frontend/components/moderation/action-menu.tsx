'use client'

import { useState } from 'react'
import { Copy, Flag, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { ReportModal } from '@/components/moderation/report-modal'
import type { ReportType } from '@/lib/constants/report-reasons'
import { toast } from 'sonner'

export interface ActionMenuProps {
  isOwner?: boolean
  reportType?: ReportType
  contentId?: string
  copyLink?: string
  onEdit?: () => void
  onDelete?: () => void | Promise<void>
  deleteLabel?: string
  reportLabel?: string
  className?: string
  size?: 'sm' | 'default'
  disabled?: boolean
}

export function ActionMenu({
  isOwner = false,
  reportType,
  contentId,
  copyLink,
  onEdit,
  onDelete,
  deleteLabel = 'Delete',
  reportLabel = 'Report',
  className,
  size = 'sm',
  disabled = false,
}: ActionMenuProps) {
  const [reportOpen, setReportOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleCopy = async () => {
    if (!copyLink) return
    try {
      await navigator.clipboard.writeText(copyLink)
      toast.success('Copied!')
    } catch {
      toast.error('Could not copy link')
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    setDeleting(true)
    try {
      await onDelete()
      setDeleteOpen(false)
    } catch {
      toast.error('Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  const showReport = !isOwner && reportType && contentId
  const showOwnerActions = isOwner && (onEdit || onDelete)
  const showCopy = Boolean(copyLink)

  if (!showReport && !showOwnerActions && !showCopy) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size={size === 'sm' ? 'icon' : 'default'}
            className={className}
            disabled={disabled}
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="w-4 h-4" />
            <span className="sr-only">More options</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          {showCopy && (
            <DropdownMenuItem onClick={() => void handleCopy()}>
              <Copy className="w-4 h-4 mr-2" />
              Copy link
            </DropdownMenuItem>
          )}
          {isOwner && onEdit && (
            <DropdownMenuItem
              onClick={() => {
                onEdit()
              }}
            >
              <Pencil className="w-4 h-4 mr-2" />
              Edit
            </DropdownMenuItem>
          )}
          {isOwner && onDelete && (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {deleteLabel}
            </DropdownMenuItem>
          )}
          {showReport && (showCopy || showOwnerActions) && <DropdownMenuSeparator />}
          {showReport && (
            <DropdownMenuItem onClick={() => setReportOpen(true)}>
              <Flag className="w-4 h-4 mr-2" />
              {reportLabel}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {showReport && (
        <ReportModal
          open={reportOpen}
          onOpenChange={setReportOpen}
          reportType={reportType!}
          contentId={contentId!}
          title={reportLabel}
        />
      )}

      {isOwner && onDelete && (
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent onClick={(e) => e.stopPropagation()}>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this content?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. The content will be permanently removed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deleting}
                onClick={(e) => {
                  e.preventDefault()
                  void handleDelete()
                }}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  )
}

/** @deprecated Use ActionMenu */
export const ContentOptionsMenu = ActionMenu
