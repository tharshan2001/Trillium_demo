import { useRef, useState } from 'react'
import { CloudUpload, FileText, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DOCUMENT_UPLOAD } from '@/lib/constants'
import { formatBytes } from '@/lib/format'
import { cn } from '@/lib/utils'

const ACCEPT = Object.entries(DOCUMENT_UPLOAD.accept)
  .flatMap(([mime, exts]) => [mime, ...exts])
  .join(',')

export function FileDropzone({ file, onChange, error }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  const pick = (f) => onChange(f ?? null)

  if (file) {
    return (
      <div className={cn('flex items-center gap-3 rounded-lg border p-3', error && 'border-destructive')}>
        <FileText className="size-8 shrink-0 text-ink-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{file.name}</p>
          <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={() => pick(null)} aria-label="Remove file">
          <X />
        </Button>
      </div>
    )
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        pick(e.dataTransfer.files?.[0])
      }}
      className={cn(
        'flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors',
        dragging ? 'border-brand-500 bg-brand-50' : 'border-border',
        error && 'border-destructive',
      )}
    >
      <CloudUpload className="size-7 text-ink-400" aria-hidden />
      <p className="text-xs text-muted-foreground">Drag and drop file here, or</p>
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
        Browse File
      </Button>
      <p className="text-xs text-muted-foreground">
        Supported: {DOCUMENT_UPLOAD.label} (Max {formatBytes(DOCUMENT_UPLOAD.maxBytes)})
      </p>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        aria-label="Choose file"
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}
