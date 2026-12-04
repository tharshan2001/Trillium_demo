import { useState } from 'react'
import { CalendarClock, Check, Eye, FileText, History, Mail, MessageSquare, MoreHorizontal, Pencil, Phone, Plus, StickyNote, Users } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pill, PriorityBadge, StatusPill } from '@/components/common/badges'
import { CharCounterTextarea, NativeSelect } from '@/components/common/form'
import { EmptyState, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { torontoDateKey } from '@/lib/business-time'
import { formatDate, formatDateTime } from '@/lib/format'
import { useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'
import { useAddNote, useLeadActivity, useLeadCommunications, useLeadNotes, useLeadTasks } from '../api'
import { ActivityTimeline } from '../components/ActivityTimeline'
import { FollowUpPanel } from './FollowUpPanel'
import { TaskActionDialog } from './TaskActionDialog'
import { TaskDetailsDialog } from './TaskDetailsDialog'

const TYPE_ICONS = { Call: Phone, Email: Mail, Meeting: Users, WhatsApp: MessageSquare, 'Document Follow-Up': FileText, Other: CalendarClock }

const SUBTABS = [
  { key: 'followups', label: 'Follow-Ups', icon: CalendarClock },
  { key: 'activities', label: 'Activities', icon: History },
  { key: 'notes', label: 'Notes', icon: StickyNote },
]

function TaskStatus({ task }) {
  if (task.is_overdue) return <StatusPill status={task.escalated_at ? 'Escalated' : 'Overdue'} />
  return <StatusPill status={task.status} />
}

function FollowUpTable({ lead }) {
  const { can } = useAuth()
  const { data: lookups } = useLookups()
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [dueOn, setDueOn] = useState('')
  const [viewing, setViewing] = useState(null)
  const [panel, setPanel] = useState({ open: false, task: null, prompt: false })
  const [action, setAction] = useState({ task: null, mode: null })
  const { data, isLoading } = useLeadTasks(lead.lead_id, { status, category })
  const manage = can('tasks.manage')
  const tasks = (data?.data ?? []).filter((task) => !dueOn || torontoDateKey(task.due_at) === dueOn)

  return (
    <SectionCard
      title="Follow-Up Tasks"
      actions={
        manage && (
          <Button size="sm" onClick={() => setPanel({ open: true, task: null, prompt: false })}>
            <Plus /> Add Follow-Up
          </Button>
        )
      }
    >
      <div className="mb-3 flex flex-wrap gap-2">
        <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="overdue">Overdue</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </NativeSelect>
        <NativeSelect aria-label="Type" value={category} onChange={(e) => setCategory(e.target.value)} className="w-44">
          <option value="">All Types</option>
          {lookups?.task_categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </NativeSelect>
        <Input type="date" aria-label="Due date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className="h-8 w-44" />
        {dueOn && (
          <Button variant="ghost" size="sm" onClick={() => setDueOn('')}>
            Clear date
          </Button>
        )}
      </div>
      {isLoading ? (
        <LoadingBlock />
      ) : !tasks.length ? (
        <EmptyState title="No follow-ups" description={dueOn || status || category ? 'No follow-ups match these filters.' : 'Add a follow-up to schedule the next action with this lead.'} />
      ) : (
        <Table>
          <TableHeader className="bg-muted/50 text-[11px] tracking-wide uppercase">
            <TableRow>
              <TableHead>Task / Subject</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead>Assigned To</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((task) => {
              const Icon = TYPE_ICONS[task.category] ?? CalendarClock
              return (
                <TableRow key={task.task_id} className={cn('text-[13px]', task.is_overdue && 'bg-red-50/50')}>
                  <TableCell className="min-w-48">
                    <p className="font-medium">{task.subject}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      {task.priority !== 'Normal' && <PriorityBadge priority={task.priority} />}
                      {task.creation_method === 'Automatic' && <Pill tone="gray">Auto reminder</Pill>}
                      {task.is_rescheduled && <span>Originally {formatDate(task.original_due_at)}</span>}
                      {task.completion_outcome && <span>Outcome: {task.completion_outcome}</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="size-3.5 text-muted-foreground" /> {task.category}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDateTime(task.due_at)}</TableCell>
                  <TableCell>{task.assignee?.short_name}</TableCell>
                  <TableCell>
                    <TaskStatus task={task} />
                  </TableCell>
                  <TableCell>
                    {!(manage && task.is_open) && (
                      <div className="flex justify-end">
                        <Button variant="outline" size="icon-sm" aria-label="View follow-up" onClick={() => setViewing(task)}>
                          <Eye />
                        </Button>
                      </div>
                    )}
                    {manage && task.is_open && (
                      <div className="flex justify-end gap-1">
                        <Button variant="outline" size="icon-sm" aria-label="Edit follow-up" onClick={() => setPanel({ open: true, task, prompt: false })}>
                          <Pencil />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          aria-label="Mark complete"
                          className="border-brand-200 text-brand-600"
                          onClick={() => setAction({ task, mode: 'complete' })}
                        >
                          <Check />
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon-sm" aria-label="More">
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setViewing(task)}>View details</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setAction({ task, mode: 'reschedule' })}>Reschedule</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setAction({ task, mode: 'escalate' })}>Escalate to manager</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={() => setAction({ task, mode: 'cancel' })}>
                              Cancel follow-up
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">Showing {data?.data.length ?? 0} tasks</p>

      <FollowUpPanel lead={lead} task={panel.task} prompt={panel.prompt} open={panel.open} onOpenChange={(o) => !o && setPanel({ open: false, task: null, prompt: false })} />
      <TaskActionDialog
        task={action.task}
        mode={action.mode}
        open={!!action.mode}
        onOpenChange={(o) => !o && setAction({ task: null, mode: null })}
        onPromptNextAction={() => {
          toast.info('No upcoming follow-up – schedule the next action.')
          setPanel({ open: true, task: null, prompt: true })
        }}
      />
      <TaskDetailsDialog task={viewing} onClose={() => setViewing(null)} />
    </SectionCard>
  )
}

function CommunicationsList({ lead, onLog }) {
  const { can } = useAuth()
  const { data, isLoading } = useLeadCommunications(lead.lead_id)
  return (
    <SectionCard
      title="Communication History"
      actions={
        can('communications.log') && (
          <Button size="sm" onClick={() => onLog('Phone')}>
            <Plus /> Log interaction
          </Button>
        )
      }
    >
      {isLoading ? (
        <LoadingBlock />
      ) : !data?.data.length ? (
        <EmptyState title="No calls, emails or meetings logged yet" />
      ) : (
        <ul className="divide-y">
          {data.data.map((c) => {
            const Icon = c.communication_type === 'Phone' ? Phone : c.communication_type === 'Email' ? Mail : c.communication_type === 'Meeting' ? Users : MessageSquare
            return (
              <li key={c.communication_id} className="flex gap-3 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{c.subject ?? c.communication_type}</span>
                    <Pill tone={c.direction === 'Inbound' ? 'blue' : 'neutral'}>{c.direction}</Pill>
                    <Pill tone={['Connected', 'Replied', 'Held'].includes(c.communication_outcome) ? 'green' : 'gray'}>{c.communication_outcome}</Pill>
                  </div>
                  {c.message_content && <p className="mt-0.5 text-xs text-muted-foreground">{c.message_content}</p>}
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatDateTime(c.occurred_at)} · {c.performer?.name ?? c.sender_reference}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}

function NotesPanel({ lead }) {
  const { can } = useAuth()
  const [text, setText] = useState('')
  const [error, setError] = useState(null)
  const { data, isLoading } = useLeadNotes(lead.lead_id)
  const add = useAddNote({
    success: 'Note added',
    onSuccess: () => setText(''),
    onError: (e) => setError(e.errors?.note_content ?? e.message),
  })
  return (
    <SectionCard title="Notes">
      {can('communications.log') && (
        <form
          className="mb-4 grid gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setError(null)
            if (!text.trim()) return setError('Write a note first.')
            add.mutate({ leadId: lead.lead_id, note_content: text })
          }}
        >
          <CharCounterTextarea aria-label="New note" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note about this lead…" />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button type="submit" size="sm" className="justify-self-end" disabled={add.isPending}>
            Add note
          </Button>
        </form>
      )}
      {isLoading ? (
        <LoadingBlock />
      ) : (
        <ul className="grid gap-3">
          {data?.data.map((n) => (
            <li key={n.note_id} className="rounded-lg border bg-muted/30 p-3">
              <p className="text-sm whitespace-pre-line">{n.note_content}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {n.author?.name ?? 'System'} · {formatDateTime(n.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

export function FollowUpsTab() {
  const { lead, openLog, openDialog } = useOutletContext()
  const { can } = useAuth()
  const [tab, setTab] = useState('followups')
  const [showNext, setShowNext] = useState(false)
  const { data: activity } = useLeadActivity(lead.lead_id, { per_page: 4 })
  const { data: openTasks } = useLeadTasks(lead.lead_id, { status: 'open' })
  const nextTask = openTasks?.data.find((task) => task.task_id === lead.next_follow_up?.task_id)

  return (
    <div className="grid gap-4">
      <div className="flex gap-1 rounded-lg border bg-card p-1 shadow-xs sm:w-fit">
        {SUBTABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground',
              tab === key && 'bg-brand-500 text-white',
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
        <Link to={`/leads/${lead.lead_id}/history`} className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground">
          <History className="size-4" /> History
        </Link>
      </div>

      {tab === 'followups' && <FollowUpTable lead={lead} />}
      {tab === 'activities' && <CommunicationsList lead={lead} onLog={openLog} />}
      {tab === 'notes' && <NotesPanel lead={lead} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Recent Activities" icon={History}>
          {activity?.data.length ? <ActivityTimeline items={activity.data} compact /> : <EmptyState title="No activity yet" />}
        </SectionCard>
        <SectionCard title="Next Follow-Up" icon={CalendarClock}>
          {lead.next_follow_up ? (
            <div className="flex gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                <CalendarClock className="size-5" />
              </span>
              <div className="text-sm">
                <p className="font-medium">{lead.next_follow_up.subject}</p>
                {lead.overdue_task_count > 0 ? <StatusPill status="Overdue" className="mt-1" /> : <StatusPill status="Pending" className="mt-1" />}
                <p className="mt-1.5 text-xs text-muted-foreground">Due: {formatDateTime(lead.next_follow_up.due_at)}</p>
                <p className="text-xs text-muted-foreground">Assigned to: {nextTask?.assignee?.name ?? lead.assignee?.name}</p>
                {nextTask && (
                  <button type="button" className="mt-2 text-xs font-semibold text-brand-600 hover:underline" onClick={() => setShowNext(true)}>
                    View Details →
                  </button>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              title="No follow-up scheduled"
              description="Every active lead should have a next action."
              action={
                can('tasks.manage') && (
                  <Button size="sm" className="mt-2" onClick={() => openDialog('followup-prompt')}>
                    Schedule next action
                  </Button>
                )
              }
            />
          )}
        </SectionCard>
      </div>
      <TaskDetailsDialog task={showNext ? nextTask : null} onClose={() => setShowNext(false)} />
    </div>
  )
}
