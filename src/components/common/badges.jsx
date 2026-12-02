import { cn } from '@/lib/utils'

/*
 * Status vocabulary. Pills are small, sentence case and quiet: colour is a hint,
 * the label always carries the meaning. One pill per row is the default.
 */
const TONES = {
  neutral: 'bg-ink-50 text-ink-700 ring-ink-200',
  ink: 'bg-brand-500 text-white ring-ink-900',
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  blue: 'bg-blue-50 text-blue-800 ring-blue-100',
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-100',
  yellow: 'bg-amber-50 text-amber-800 ring-amber-100',
  orange: 'bg-orange-50 text-orange-800 ring-orange-100',
  purple: 'bg-violet-50 text-violet-800 ring-violet-100',
  gray: 'bg-ink-50 text-ink-500 ring-ink-100',
  red: 'bg-red-50 text-red-800 ring-red-100',
}

const DOTS = {
  neutral: 'bg-ink-400',
  ink: 'bg-white',
  brand: 'bg-brand-500',
  blue: 'bg-blue-500',
  green: 'bg-emerald-500',
  yellow: 'bg-amber-500',
  orange: 'bg-orange-500',
  purple: 'bg-violet-500',
  gray: 'bg-ink-300',
  red: 'bg-red-500',
}

export function Pill({ tone = 'neutral', dot = false, className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] max-w-full shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        TONES[tone] ?? TONES.neutral,
        className,
      )}
      {...props}
    >
      {dot && <span className={cn('size-1.5 shrink-0 rounded-full', DOTS[tone] ?? DOTS.neutral)} aria-hidden />}
      <span className="truncate">{children}</span>
    </span>
  )
}

const STAGE_TONES = {
  NEW_LEAD: 'neutral',
  CONTACT_ATTEMPTED: 'neutral',
  CONTACTED: 'blue',
  INTERESTED: 'blue',
  APPLICATION_STARTED: 'purple',
  APPLICATION_SUBMITTED: 'purple',
  ACCEPTED: 'purple',
  DEPOSIT_PAID: 'yellow',
  ENROLLED: 'green',
  STARTED_PROGRAM: 'green',
  DEFERRED: 'orange',
  LOST: 'gray',
  INACTIVE: 'gray',
}

/** Stage: neutral pill with a coloured dot, so a column of stages stays calm. */
export function StageBadge({ stage, className }) {
  if (!stage) return null
  const tone = STAGE_TONES[stage.stage_code]
  return (
    <span className={cn('inline-flex h-[22px] max-w-full items-center gap-1.5 rounded-md bg-white px-2 text-xs font-medium whitespace-nowrap text-ink-800 ring-1 ring-ink-200 ring-inset', className)}>
      <span className={cn('size-1.5 shrink-0 rounded-full', DOTS[tone])} aria-hidden />
      <span className="truncate">{stage.stage_name}</span>
    </span>
  )
}

/** Lead source is reference data: plain text, not a coloured pill. */
export function SourceLabel({ source, className }) {
  if (!source) return null
  return <span className={cn('text-xs text-muted-foreground', className)}>{source.source_name}</span>
}

const STATUS_TONES = {
  New: 'neutral',
  Assigned: 'neutral',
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

const STATUS_LABELS = { Assigned: 'To do', Valid: 'Verified', 'Additional Docs Required': 'Docs required' }

export function StatusPill({ status, className }) {
  if (!status) return null
  return (
    <Pill tone={STATUS_TONES[status] ?? 'neutral'} dot className={className}>
      {STATUS_LABELS[status] ?? status}
    </Pill>
  )
}

/** Only High and Critical are worth showing; Normal and Low stay silent. */
export function PriorityBadge({ priority, className }) {
  if (priority !== 'High' && priority !== 'Critical') return null
  return (
    <Pill tone={priority === 'Critical' ? 'red' : 'orange'} className={className}>
      {priority}
    </Pill>
  )
}
