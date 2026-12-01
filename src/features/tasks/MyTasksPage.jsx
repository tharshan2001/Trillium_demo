import { useState } from 'react'
import { Check, ListChecks, MoreHorizontal } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pill, PriorityBadge, StageBadge, StatusPill } from '@/components/common/badges'
import { NativeSelect } from '@/components/common/form'
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pager, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { useTasks } from '@/features/leads/api'
import { TaskActionDialog } from '@/features/leads/followups/TaskActionDialog'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

const WHEN = { open: 'All open', today: 'Due today', overdue: 'Overdue', completed: 'Completed', '': 'All' }

export function MyTasksPage() {
  const { can } = useAuth()
  const [params, setParams] = useSearchParams()
  const when = params.get('when') ?? 'open'
  const scope = params.get('scope') ?? 'mine'
  const [page, setPage] = useState(1)
  const [action, setAction] = useState({ task: null, mode: null })
  const { data, isLoading, error, refetch } = useTasks({ when, scope, page, per_page: 15 })

  const update = (key, value) => {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
    setPage(1)
  }

  return (
    <>
      <PageHeader title="My Tasks" icon={ListChecks} description="Lead follow-ups assigned to you, including automatic reminder tasks." />
      <SectionCard>
        <div className="mb-3 flex flex-wrap gap-2">
          <div className="flex flex-wrap gap-1 rounded-lg border p-0.5">
            {Object.entries(WHEN).map(([key, label]) => (
              <Button key={key} size="sm" variant={when === key ? 'default' : 'ghost'} onClick={() => update('when', key)}>
                {label}
              </Button>
            ))}
          </div>
          {can('dashboard.team_view') && (
            <NativeSelect aria-label="Scope" className="w-44" value={scope} onChange={(e) => update('scope', e.target.value)}>
              <option value="mine">Assigned to me</option>
              <option value="team">Whole team</option>
            </NativeSelect>
          )}
        </div>
        {isLoading ? (
          <LoadingBlock />
        ) : error ? (
          <ErrorBlock error={error} onRetry={refetch} />
        ) : !data.data.length ? (
          <EmptyState title="No tasks here" description="Follow-ups you create or that reminders generate will appear here." />
        ) : (
          <>
            <Table>
              <TableHeader className="bg-muted/50 text-[11px] uppercase">
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Lead</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((task) => (
                  <TableRow key={task.task_id} className={cn('text-[13px]', task.is_overdue && 'bg-red-50/50')}>
                    <TableCell className="min-w-52">
                      <p className={cn('font-medium', task.status === 'Completed' && 'text-muted-foreground line-through')}>{task.subject}</p>
                      <div className="mt-0.5 flex gap-1.5">
                        <span className="text-[11px] text-muted-foreground">{task.category}</span>
                        {task.priority !== 'Normal' && <PriorityBadge priority={task.priority} />}
                        {task.creation_method === 'Automatic' && <Pill tone="gray">Auto reminder</Pill>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Link to={`/leads/${task.lead.lead_id}/follow-ups`} className="font-medium hover:text-brand-600">
                        {task.lead.full_name}
                      </Link>
                      <p className="text-[11px] text-muted-foreground">{task.lead.lead_number}</p>
                    </TableCell>
                    <TableCell>
                      <StageBadge stage={task.lead.stage} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTime(task.due_at)}</TableCell>
                    <TableCell>{task.assignee?.short_name}</TableCell>
                    <TableCell>
                      <StatusPill status={task.is_overdue ? (task.escalated_at ? 'Escalated' : 'Overdue') : task.status} />
                    </TableCell>
                    <TableCell>
                      {task.is_open && can('tasks.manage') && (
                        <div className="flex justify-end gap-1">
                          <Button size="xs" onClick={() => setAction({ task, mode: 'complete' })}>
                            <Check /> Complete
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="outline" size="icon-xs" aria-label="More">
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => setAction({ task, mode: 'reschedule' })}>Reschedule</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => setAction({ task, mode: 'escalate' })}>Escalate</DropdownMenuItem>
                              <DropdownMenuItem variant="destructive" onSelect={() => setAction({ task, mode: 'cancel' })}>
                                Cancel
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager meta={data.meta} label="tasks" onPageChange={setPage} />
          </>
        )}
      </SectionCard>
      <TaskActionDialog task={action.task} mode={action.mode} open={!!action.mode} onOpenChange={(o) => !o && setAction({ task: null, mode: null })} />
    </>
  )
}
