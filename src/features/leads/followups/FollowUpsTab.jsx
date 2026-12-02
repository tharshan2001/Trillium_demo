import { useState } from 'react'
import { CalendarClock, FileText, Mail, MessageSquare, MoreHorizontal, Phone, Plus, Users } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Pill, PriorityBadge, StatusPill } from '@/components/common/badges'
import { EmptyState, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDate, formatDue } from '@/lib/format'
import { useClock } from '@/lib/query'
import { cn } from '@/lib/utils'
import { useLeadTasks } from '../api'
import { FollowUpPanel } from './FollowUpPanel'
import { TaskActionDialog } from './TaskActionDialog'

const TYPE_ICONS = { Call: Phone, Email: Mail, Meeting: Users, WhatsApp: MessageSquare, 'Document Follow-Up': FileText, Other: CalendarClock }

const FILTERS = [
  ['open', 'Open'],
  ['overdue', 'Overdue'],
  ['completed', 'Completed'],
  ['', 'All'],
]

export function FollowUpsTab() {
  const { lead } = useOutletContext()
  const { can } = useAuth()
  const { now } = useClock()
  const [status, setStatus] = useState('open')
  const [panel, setPanel] = useState({ open: false, task: null, prompt: false })
  const [action, setAction] = useState({ task: null, mode: null })
  const { data, isLoading } = useLeadTasks(lead.lead_id, { status })
  const manage = can('tasks.manage')
  const tasks = data?.data ?? []

  return (
    <SectionCard
      title="Follow-ups"
      description="Every active lead should have a next step. Reminders follow Toronto business hours."
      actions={
        manage && (
          <Button size="sm" variant="ink" onClick={() => setPanel({ open: true, task: null, prompt: false })}>
            <Plus /> New follow-up
          </Button>
        )
      }
      bodyClassName="pt-2"
    >
      <div role="radiogroup" aria-label="Filter follow-ups" className="mb-3 flex flex-wrap gap-1.5">
        {FILTERS.map(([key, label]) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={status === key}
            onClick={() => setStatus(key)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium',
              status === key ? 'border-brand-500 bg-brand-500 text-white' : 'bg-white text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : !tasks.length ? (
        <EmptyState
          icon={CalendarClock}
          title={status === 'open' ? 'No open follow-ups' : 'No follow-ups here'}
          description={status === 'open' ? 'Schedule the next step so this lead keeps moving.' : 'Try another filter.'}
          action={
            manage &&
            status === 'open' && (
              <Button size="sm" variant="outline" className="mt-2" onClick={() => setPanel({ open: true, task: null, prompt: true })}>
                Schedule next step
              </Button>
            )
          }
        />
      ) : (
        <ul className="divide-y rounded-lg border">
          {tasks.map((task) => {
            const Icon = TYPE_ICONS[task.category] ?? CalendarClock
            const done = task.status === 'Completed'
            return (
              <li key={task.task_id} className="flex items-center gap-3 px-3 py-3">
                {manage && task.is_open ? (
                  <Checkbox aria-label={`Complete: ${task.subject}`} checked={false} onCheckedChange={() => setAction({ task, mode: 'complete' })} className="size-[18px]" />
                ) : (
                  <span className="size-[18px] shrink-0" aria-hidden />
                )}
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-label={task.category} />
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-sm font-medium', (done || task.status === 'Cancelled') && 'text-muted-foreground line-through')}>{task.subject}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span>{task.assignee?.name}</span>
                    {task.is_rescheduled && <span>· Originally {formatDate(task.original_due_at, 'MMM d')}</span>}
                    {task.completion_outcome && <span>· {task.completion_outcome}</span>}
                    {task.creation_method === 'Automatic' && <span>· Automatic reminder</span>}
                  </p>
                </div>
                <PriorityBadge priority={task.priority} />
                {task.is_open ? (
                  <span className={cn('tabular shrink-0 text-xs whitespace-nowrap', task.is_overdue ? 'font-medium text-brand-600' : 'text-muted-foreground')}>
                    {task.escalated_at ? 'Escalated · ' : ''}
                    {formatDue(task.due_at, now)}
                  </span>
                ) : (
                  <StatusPill status={task.status} />
                )}
                {manage && task.is_open ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${task.subject}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setPanel({ open: true, task, prompt: false })}>Edit</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAction({ task, mode: 'reschedule' })}>Reschedule</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAction({ task, mode: 'escalate' })}>Escalate to manager</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setAction({ task, mode: 'cancel' })}>
                        Cancel follow-up
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <span className="size-7 shrink-0" aria-hidden />
                )}
              </li>
            )
          })}
        </ul>
      )}
      {tasks.some((t) => t.creation_method === 'Automatic') && (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Pill tone="gray">Automatic reminder</Pill> tasks are created when a lead does not respond to contact attempts.
        </p>
      )}

      <FollowUpPanel lead={lead} task={panel.task} prompt={panel.prompt} open={panel.open} onOpenChange={(o) => !o && setPanel({ open: false, task: null, prompt: false })} />
      <TaskActionDialog
        task={action.task}
        mode={action.mode}
        open={!!action.mode}
        onOpenChange={(o) => !o && setAction({ task: null, mode: null })}
        onPromptNextAction={() => {
          toast.info('No upcoming follow-up – schedule the next step.')
          setPanel({ open: true, task: null, prompt: true })
        }}
      />
    </SectionCard>
  )
}
