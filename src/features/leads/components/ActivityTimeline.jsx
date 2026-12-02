import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  CircleX,
  FileText,
  FolderOpen,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  StickyNote,
  UserPlus,
  Users,
} from 'lucide-react'
import { formatDate, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'

const ICONS = {
  lead_created: UserPlus,
  lead_updated: Pencil,
  stage_changed: ArrowRightLeft,
  assigned: Users,
  task_created: Plus,
  task_updated: Pencil,
  task_completed: CheckCircle2,
  task_rescheduled: ArrowRightLeft,
  task_cancelled: CircleX,
  note_added: StickyNote,
  document_uploaded: FileText,
  document_replaced: FileText,
  document_verified: FileText,
  document_archived: FileText,
  application_created: FolderOpen,
  application_updated: FolderOpen,
  escalated: AlertTriangle,
}

function iconFor(activity) {
  if (activity.activity_type === 'communication_logged') {
    if (activity.summary.startsWith('Email')) return Mail
    if (activity.summary.startsWith('WhatsApp')) return MessageSquare
    if (activity.summary.startsWith('Meeting')) return Users
    return Phone
  }
  return ICONS[activity.activity_type] ?? FileText
}

export function ActivityTimeline({ items, compact = false }) {
  return (
    <ol className="relative">
      {items.map((a, i) => {
        const Icon = iconFor(a)
        const warn = a.activity_type === 'escalated'
        const note = a.activity_type === 'note_added'
        return (
          <li key={a.activity_id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < items.length - 1 && <span className="absolute top-7 bottom-0 left-[13px] w-px bg-border" aria-hidden />}
            <span
              className={cn(
                'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border bg-white',
                warn ? 'border-brand-200 text-brand-600' : 'border-ink-200 text-ink-500',
              )}
            >
              <Icon className="size-3.5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium">{a.summary}</p>
                <time className="tabular shrink-0 text-xs text-muted-foreground" dateTime={a.occurred_at}>
                  {formatDate(a.occurred_at, 'MMM d')}, {formatTime(a.occurred_at)}
                </time>
              </div>
              {!compact && a.details && (
                <p className={cn('mt-1 text-sm whitespace-pre-line text-muted-foreground', note && 'rounded-md bg-ink-50 px-3 py-2 text-foreground')}>{a.details}</p>
              )}
              <p className="mt-0.5 text-xs text-muted-foreground">{a.performer?.name ?? 'System'}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
