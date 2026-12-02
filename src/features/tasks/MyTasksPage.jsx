import { useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PriorityBadge, StatusPill } from '@/components/common/badges'
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pager, TabBar } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { useTasks } from '@/features/leads/api'
import { TaskActionDialog } from '@/features/leads/followups/TaskActionDialog'
import { formatDue } from '@/lib/format'
import { useClock } from '@/lib/query'
import { cn } from '@/lib/utils'

const VIEWS = [
  { key: 'open', label: 'Open' },
  { key: 'today', label: 'Due today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
]

export function MyTasksPage() {
  const { can } = useAuth()
  const { now } = useClock()
  const [params, setParams] = useSearchParams()
  const when = params.get('when') ?? 'open'
  const scope = params.get('scope') ?? 'mine'
  const [page, setPage] = useState(1)
  const [action, setAction] = useState({ task: null, mode: null })
  const { data, isLoading, error, refetch } = useTasks({ when, scope, page, per_page: 20 })
  const manage = can('tasks.manage')

  const update = (key, value) => {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
    setPage(1)
  }

  return (
    <>
      <PageHeader
        title="My tasks"
        description="Lead follow-ups, including the reminder tasks created when a lead does not respond."
        actions={
          can('dashboard.team_view') && (
            <div role="radiogroup" aria-label="Whose tasks" className="flex rounded-lg border bg-white p-0.5">
              {[
                ['mine', 'Mine'],
                ['team', 'Whole team'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={scope === key}
                  onClick={() => update('scope', key)}
                  className={cn('rounded-md px-3 py-1 text-sm font-medium', scope === key ? 'bg-brand-500 text-white' : 'text-muted-foreground hover:text-foreground')}
                >
                  {label}
                </button>
              ))}
            </div>
          )
        }
      />
      <TabBar label="Task views" items={VIEWS} value={when} onChange={(key) => update('when', key)} className="mb-4" />

      <div className="rounded-xl border bg-card">
        {isLoading ? (
          <div className="p-4">
            <LoadingBlock rows={6} />
          </div>
        ) : error ? (
          <ErrorBlock error={error} onRetry={refetch} />
        ) : !data.data.length ? (
          <EmptyState title="Nothing here" description="Follow-ups you create, and reminder tasks, appear in this list." />
        ) : (
          <>
            <ul className="divide-y">
              {data.data.map((task) => (
                <li key={task.task_id} className="flex items-center gap-3 px-4 py-3">
                  {manage && task.is_open ? (
                    <Checkbox aria-label={`Complete: ${task.subject}`} checked={false} onCheckedChange={() => setAction({ task, mode: 'complete' })} className="size-[18px]" />
                  ) : (
                    <span className="size-[18px] shrink-0" aria-hidden />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className={cn('truncate text-sm font-medium', !task.is_open && 'text-muted-foreground line-through')}>{task.subject}</p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <Link to={`/leads/${task.lead.lead_id}/follow-ups`} className="font-medium text-foreground hover:underline">
                        {task.lead.full_name}
                      </Link>
                      <span aria-hidden>·</span>
                      <span>{task.lead.stage.stage_name}</span>
                      <span aria-hidden>·</span>
                      <span>{task.category}</span>
                      {scope === 'team' && (
                        <>
                          <span aria-hidden>·</span>
                          <span>{task.assignee?.name}</span>
                        </>
                      )}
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
              ))}
            </ul>
            <div className="border-t px-3 pb-3">
              <Pager meta={data.meta} label="tasks" onPageChange={setPage} />
            </div>
          </>
        )}
      </div>
      <TaskActionDialog task={action.task} mode={action.mode} open={!!action.mode} onOpenChange={(o) => !o && setAction({ task: null, mode: null })} />
    </>
  )
}
