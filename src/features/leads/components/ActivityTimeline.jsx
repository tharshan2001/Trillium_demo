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
        return (
          <li key={a.activity_id} className="relative flex gap-3 pb-4 last:pb-0">
            {i < items.length - 1 && <span className="absolute top-8 bottom-0 left-4 w-px bg-border" aria-hidden />}
            <span
              className={cn(
                'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border bg-white',
                warn ? 'border-red-200 text-red-600' : 'border-brand-100 text-brand-500',
              )}
            >
              <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[13px] font-medium">{a.summary}</p>
                <span className="shrink-0 text-right text-[11px] leading-tight text-muted-foreground">
                  {formatDate(a.occurred_at)}
                  <br />
                  {formatTime(a.occurred_at)}
                </span>
              </div>
              {!compact && a.details && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{a.details}</p>}
              <p className="text-[11px] text-muted-foreground">{a.performer?.name ?? 'System'}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
