import { cn } from '@/lib/utils'

const TONES = {
  neutral: 'border-zinc-300 bg-white text-zinc-700',
  brand: 'border-brand-200 bg-brand-50 text-brand-700',
  blue: 'border-blue-200 bg-blue-50 text-blue-700',
  sky: 'border-sky-200 bg-sky-50 text-sky-700',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  yellow: 'border-amber-200 bg-amber-50 text-amber-700',
  orange: 'border-orange-200 bg-orange-50 text-orange-700',
  pink: 'border-pink-200 bg-pink-50 text-pink-700',
  purple: 'border-violet-200 bg-violet-50 text-violet-700',
  teal: 'border-teal-200 bg-teal-50 text-teal-700',
  gray: 'border-zinc-200 bg-zinc-100 text-zinc-600',
  red: 'border-red-200 bg-red-50 text-red-700',
}

export function Pill({ tone = 'neutral', className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center gap-1 rounded-full border px-2 text-[10px] font-semibold tracking-wide whitespace-nowrap uppercase',
        TONES[tone] ?? TONES.neutral,
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}

const STAGE_TONES = {
  NEW_LEAD: 'neutral',
  CONTACT_ATTEMPTED: 'neutral',
  CONTACTED: 'neutral',
  INTERESTED: 'blue',
  APPLICATION_STARTED: 'blue',
  APPLICATION_SUBMITTED: 'blue',
  ACCEPTED: 'purple',
  DEPOSIT_PAID: 'yellow',
  ENROLLED: 'green',
  STARTED_PROGRAM: 'green',
  DEFERRED: 'orange',
  LOST: 'gray',
  INACTIVE: 'gray',
}

export function StageBadge({ stage, className }) {
  if (!stage) return null
  return (
    <Pill tone={STAGE_TONES[stage.stage_code]} className={className}>
      {stage.stage_name}
    </Pill>
  )
}

export function SourceBadge({ source, className }) {
  if (!source) return null
  return (
    <Pill tone={source.tone} className={cn('font-medium', className)}>
      {source.source_name}
    </Pill>
  )
}

const STATUS_TONES = {
  New: 'neutral',
  Assigned: 'yellow',
  Pending: 'yellow',
  'In Progress': 'blue',
  Waiting: 'purple',
  Completed: 'green',
  Cancelled: 'gray',
  Overdue: 'red',
  Escalated: 'red',
  Open: 'neutral',
  Valid: 'green',
  Verified: 'green',
  Rejected: 'red',
  Expired: 'red',
  Missing: 'red',
  Archived: 'gray',
  Draft: 'gray',
  Submitted: 'blue',
  'Under Review': 'purple',
  'Additional Docs Required': 'orange',
  Approved: 'green',
  Enrolled: 'green',
  Failed: 'red',
}

export function StatusPill({ status, className }) {
  if (!status) return null
  return (
    <Pill tone={STATUS_TONES[status] ?? 'neutral'} className={className}>
      {status === 'Assigned' ? 'Pending' : status}
    </Pill>
  )
}

const PRIORITY_TONES = { Low: 'gray', Normal: 'neutral', High: 'orange', Critical: 'red' }

export function PriorityBadge({ priority, className }) {
  if (!priority) return null
  return (
    <Pill tone={PRIORITY_TONES[priority]} className={className}>
      {priority}
    </Pill>
  )
}

export function FollowUpFlag({ className }) {
  return (
    <Pill tone="yellow" className={className}>
      Follow up required
    </Pill>
  )
}
