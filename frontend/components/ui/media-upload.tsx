'use client'

import { useCallback, useRef, useState } from 'react'
import { ImageIcon, Loader2, RefreshCw, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { uploadAPI } from '@/services/api'
import { getMediaUrl } from '@/lib/config/api'
import { cn } from '@/lib/utils'

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const DEFAULT_MAX_MB = 5

export interface UploadedMedia {
  id: string
  file?: File
  preview: string
  url?: string
  status: 'pending' | 'uploading' | 'done' | 'error'
  progress: number
}

interface MediaUploadProps {
  value?: UploadedMedia[]
  onChange?: (items: UploadedMedia[]) => void
  onUploaded?: (urls: string[]) => void
  maxFiles?: number
  maxSizeMB?: number
  variant?: 'inline' | 'dropzone'
  disabled?: boolean
  className?: string
  hideButton?: boolean
}

function validateImage(file: File, maxSizeMB: number): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return 'Only JPG, PNG, and WEBP images are allowed'
  }
  if (file.size > maxSizeMB * 1024 * 1024) {
    return `Image must be under ${maxSizeMB}MB`
  }
  return null
}

function readPreview(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function MediaUpload({
  value,
  onChange,
  onUploaded,
  maxFiles = 1,
  maxSizeMB = DEFAULT_MAX_MB,
  variant = 'dropzone',
  disabled = false,
  className,
  hideButton = false,
}: MediaUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [internal, setInternal] = useState<UploadedMedia[]>([])
  const [dragActive, setDragActive] = useState(false)

  const items = value ?? internal

  const updateItems = useCallback(
    (updater: (current: UploadedMedia[]) => UploadedMedia[]) => {
      if (onChange) {
        onChange(updater(value ?? internal))
      } else {
        setInternal((current) => updater(current))
      }
    },
    [onChange, value, internal]
  )

  const uploadFile = useCallback(
    async (item: UploadedMedia) => {
      if (!item.file) return
      updateItems((current) =>
        current.map((i) => (i.id === item.id ? { ...i, status: 'uploading', progress: 30 } : i))
      )
      try {
        const { data } = await uploadAPI.uploadImages([item.file])
        const urls = (data.urls ?? []) as string[]
        const url = urls[0]
        if (!url) throw new Error('No URL returned')
        updateItems((current) =>
          current.map((i) =>
            i.id === item.id ? { ...i, status: 'done', progress: 100, url } : i
          )
        )
        onUploaded?.(urls)
      } catch {
        updateItems((current) =>
          current.map((i) => (i.id === item.id ? { ...i, status: 'error', progress: 0 } : i))
        )
        toast.error('Image upload failed')
      }
    },
    [onUploaded, updateItems]
  )

  const addFiles = useCallback(
    async (files: File[]) => {
      if (disabled) return
      const slots = maxFiles - items.length
      if (slots <= 0) {
        toast.error(`Maximum ${maxFiles} image(s) allowed`)
        return
      }

      const next: UploadedMedia[] = []
      for (const file of files.slice(0, slots)) {
        const error = validateImage(file, maxSizeMB)
        if (error) {
          toast.error(error)
          continue
        }
        const preview = await readPreview(file)
        next.push({
          id: `${Date.now()}-${file.name}`,
          file,
          preview,
          status: 'pending',
          progress: 0,
        })
      }

      if (next.length === 0) return

      const merged = [...items, ...next]
      updateItems(() => merged)
      for (const item of next) {
        void uploadFile(item)
      }
    },
    [disabled, items, maxFiles, maxSizeMB, updateItems, uploadFile]
  )

  const removeItem = (id: string) => {
    updateItems((current) => current.filter((i) => i.id !== id))
  }

  const retryItem = (item: UploadedMedia) => {
    void uploadFile(item)
  }

  const openPicker = () => inputRef.current?.click()

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={ALLOWED_TYPES.join(',')}
      multiple={maxFiles > 1}
      className="hidden"
      disabled={disabled}
      onChange={(e) => {
        void addFiles(Array.from(e.target.files ?? []))
        e.target.value = ''
      }}
    />
  )

  if (variant === 'inline') {
    return (
      <div className={cn('inline-block', className)}>
        {input}
        {!hideButton && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            disabled={disabled || items.length >= maxFiles}
            onClick={openPicker}
            aria-label="Upload image"
          >
            <ImageIcon className="h-3.5 w-3.5" />
          </Button>
        )}
        {items.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {items.map((item) => (
              <div key={item.id} className="relative h-16 w-16 overflow-hidden rounded-lg border border-border/50">
                <img
                  src={item.url ? getMediaUrl(item.url) : item.preview}
                  alt="Upload preview"
                  className="h-full w-full object-cover"
                />
                {item.status === 'uploading' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  </div>
                )}
                {item.status === 'error' && (
                  <button
                    type="button"
                    className="absolute inset-0 flex items-center justify-center bg-background/80"
                    onClick={() => retryItem(item)}
                  >
                    <RefreshCw className="h-4 w-4 text-destructive" />
                  </button>
                )}
                <button
                  type="button"
                  className="absolute right-0.5 top-0.5 rounded-full bg-background/90 p-0.5"
                  onClick={() => removeItem(item.id)}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={cn('space-y-3', className)}>
      {input}
      <div
        onDragEnter={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => {
          e.preventDefault()
          setDragActive(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragActive(false)
          void addFiles(Array.from(e.dataTransfer.files))
        }}
        className={cn(
          'rounded-xl border-2 border-dashed p-6 text-center transition-colors',
          dragActive ? 'border-primary bg-primary/5' : 'border-border/60 bg-secondary/20',
          disabled && 'pointer-events-none opacity-60'
        )}
      >
        <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
        <p className="text-sm font-medium text-foreground">Drag & drop images here</p>
        <p className="mt-1 text-xs text-muted-foreground">
          JPG, PNG, WEBP · max {maxSizeMB}MB · up to {maxFiles} file(s)
        </p>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={openPicker}>
          Choose from device
        </Button>
      </div>
      {items.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {items.map((item) => (
            <div key={item.id} className="relative aspect-square overflow-hidden rounded-lg border border-border/50">
              <img
                src={item.url ? getMediaUrl(item.url) : item.preview}
                alt="Preview"
                className="h-full w-full object-cover"
              />
              {item.status === 'uploading' && (
                <div className="absolute inset-x-0 bottom-0 h-1 bg-secondary">
                  <div className="h-full bg-primary transition-all" style={{ width: `${item.progress}%` }} />
                </div>
              )}
              {item.status === 'error' && (
                <button
                  type="button"
                  className="absolute inset-0 flex items-center justify-center bg-background/80 text-xs text-destructive"
                  onClick={() => retryItem(item)}
                >
                  Retry
                </button>
              )}
              <button
                type="button"
                className="absolute right-1 top-1 rounded-full bg-background/90 p-1"
                onClick={() => removeItem(item.id)}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function getUploadedUrls(items: UploadedMedia[]): string[] {
  return items.filter((i) => i.status === 'done' && i.url).map((i) => i.url!)
}
