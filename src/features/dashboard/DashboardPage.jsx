import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Construction, Mail, Phone } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { StageBadge, StatusPill } from '@/components/common/badges'
import { EmptyState, ErrorBlock, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { TaskActionDialog } from '@/features/leads/followups/TaskActionDialog'
import { api } from '@/lib/api-client'
import { ROLE_LABELS } from '@/lib/constants'
import { formatDate, formatDue, formatRelative, greeting } from '@/lib/format'
import { useClock, useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'
import { StageFunnel } from './StageFunnel'

function StatLink({ to, value, label }) {
  return (
    <Link to={to} className="group inline-flex items-baseline gap-1.5 rounded-sm">
      <span className="tabular text-base font-semibold text-foreground">{value}</span>
      <span className="text-sm text-muted-foreground group-hover:text-foreground group-hover:underline">{label}</span>
    </Link>
  )
}

function TodayQueue({ data, view, onComplete, now, canManage }) {
  const overdue = data.today_queue.filter((t) => t.is_overdue).length
  return (
    <SectionCard
      title="Today"
      description={`${overdue} overdue · ${data.today_queue_total - overdue} due today · ${data.done_today} done`}
      actions={
        <Link to={`/tasks?when=open&scope=${view}`} className="text-sm font-medium text-foreground hover:underline">
          All tasks
        </Link>
      }
      bodyClassName="px-2 pb-2 pt-1"
    >
      {data.today_queue.length ? (
        <ul className="divide-y">
          {data.today_queue.map((task) => (
            <li key={task.task_id} className="flex items-center gap-3 px-2 py-2.5">
              {canManage && <Checkbox aria-label={`Complete: ${task.subject}`} checked={false} onCheckedChange={() => onComplete(task)} className="size-[18px]" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{task.subject}</p>
                <p className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                  <Link to={`/leads/${task.lead.lead_id}/follow-ups`} className="truncate font-medium text-foreground hover:underline">
                    {task.lead.full_name}
                  </Link>
                  <span aria-hidden>·</span>
                  <span className="truncate">{task.lead.stage.stage_name}</span>
                  {view === 'team' && (
                    <>
                      <span aria-hidden>·</span>
                      <span className="truncate">{task.assignee?.short_name}</span>
                    </>
                  )}
                </p>
              </div>
              <span className={cn('tabular shrink-0 text-xs whitespace-nowrap', task.is_overdue ? 'font-medium text-brand-600' : 'text-muted-foreground')}>
                {formatDue(task.due_at, now)}
              </span>
              <div className="flex shrink-0 gap-0.5">
                <Button variant="ghost" size="icon-sm" asChild aria-label={`Call ${task.lead.full_name}`}>
                  <a href={`tel:${task.lead.phone_number}`}>
                    <Phone />
                  </a>
                </Button>
                <Button variant="ghost" size="icon-sm" asChild aria-label={`Email ${task.lead.full_name}`}>
                  <a href={`mailto:${task.lead.email}`}>
                    <Mail />
                  </a>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={CheckCircle2} title="Nothing due today" description="Overdue and today's follow-ups will appear here." />
      )}
      {data.today_queue_total > data.today_queue.length && (
        <Link to={`/tasks?when=open&scope=${view}`} className="flex items-center justify-center gap-1 border-t px-2 pt-2.5 pb-1 text-sm text-muted-foreground hover:text-foreground">
          {data.today_queue_total - data.today_queue.length} more <ArrowRight className="size-3.5" />
        </Link>
      )}
    </SectionCard>
  )
}

function NeedsAttention({ items, total, programName, now }) {
  return (
    <SectionCard
      title="Applicants needing action"
      description={`${total} open items`}
      actions={
        <Link to="/action-centre" className="text-sm font-medium text-foreground hover:underline">
          View all
        </Link>
      }
      bodyClassName="px-2 pb-2 pt-1"
    >
      {items.length ? (
        <ul className="divide-y">
          {items.slice(0, 5).map((item) => (
            <li key={item.key}>
              <Link to={`/leads/${item.lead_id}`} className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-muted/60">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.applicant}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.action_required} · {programName(item.program_id)}
                  </p>
                </div>
                <span
                  className={cn(
                    'shrink-0 text-xs whitespace-nowrap',
                    item.status === 'Overdue' || item.status === 'Escalated' ? 'font-medium text-brand-600' : 'text-muted-foreground',
                  )}
                >
                  {item.due_at ? formatDue(item.due_at, now) : item.status === 'Waiting' ? 'Waiting' : 'Open'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Nothing needs attention" />
      )}
    </SectionCard>
  )
}

function LimitedDashboard({ user }) {
  return (
    <SectionCard>
      <EmptyState
        icon={Construction}
        title={`The ${ROLE_LABELS[user.role]} workspace arrives in a later release`}
        description={
          user.role === 'LMS_MANAGER'
            ? 'Courses, trainers, sessions and assessments (SRS §3.4.4 onwards) are not part of this mock. Lead management is limited to TVI Team roles.'
            : 'Placements, facilities and the placement schedule are not part of this mock. Lead management is limited to TVI Team roles.'
        }
        className="py-16"
      />
    </SectionCard>
  )
}

export function DashboardPage() {
  const { user, can } = useAuth()
  const { now } = useClock()
  const { data: lookups } = useLookups()
  const [view, setView] = useState(can('dashboard.team_view') ? 'team' : 'mine')
  const [completing, setCompleting] = useState(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', view],
    queryFn: () => api.get('/dashboard', { view }),
  })
  const programName = (id) => lookups?.programs.find((p) => p.program_id === id)?.name ?? ''
  const scopeParam = view === 'mine' ? '&scope=mine' : ''

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{formatDate(now, 'EEEE, MMMM d')}</p>
          <h1 className="text-[22px] leading-tight font-semibold tracking-tight">
            {greeting(now)}, {user.name.split(' ')[0]}
          </h1>
          {data && !data.limited && (
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              <StatLink to={`/leads?flag=active${scopeParam}`} value={data.summary.active_leads} label="active leads" />
              <StatLink to="/action-centre?category=awaiting_decision" value={data.summary.pending_applications} label="applications in review" />
              <StatLink to="/leads?stage_id=7" value={data.summary.loas_pending} label="LOAs to send" />
            </p>
          )}
        </div>
        {can('dashboard.team_view') && data && !data.limited && (
          <div role="radiogroup" aria-label="Dashboard scope" className="flex rounded-lg border bg-white p-0.5">
            {[
              ['team', 'Team'],
              ['mine', 'My applicants'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={view === key}
                onClick={() => setView(key)}
                className={cn('rounded-md px-3 py-1 text-sm font-medium', view === key ? 'bg-brand-500 text-white' : 'text-muted-foreground hover:text-foreground')}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      {isLoading ? (
        <LoadingBlock rows={6} />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : data.limited ? (
        <LimitedDashboard user={user} />
      ) : (
        <div className="grid gap-5">
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <TodayQueue data={data} view={view} now={now} canManage={can('tasks.manage')} onComplete={setCompleting} />
            <NeedsAttention items={data.action_items} total={data.action_items_total} programName={programName} now={now} />
          </div>

          <StageFunnel stages={data.pipeline} total={data.total_leads} />

          <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
            <SectionCard
              title="Recent leads"
              actions={
                <Link to="/leads?sort=created_at&dir=desc" className="text-sm font-medium hover:underline">
                  View all
                </Link>
              }
              bodyClassName="px-2 pb-2 pt-1"
            >
              <ul className="divide-y">
                {data.new_leads.map((lead) => (
                  <li key={lead.lead_id}>
                    <Link to={`/leads/${lead.lead_id}`} className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-muted/60">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{lead.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {lead.program?.name} · {formatRelative(lead.created_at, now)}
                        </p>
                      </div>
                      <StageBadge stage={lead.stage} />
                    </Link>
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard
              title="Documents to review"
              description={`${data.pending_documents_total} pending, missing or expired`}
              actions={
                <Link to="/action-centre?category=missing_documents" className="text-sm font-medium hover:underline">
                  View all
                </Link>
              }
              bodyClassName="px-2 pb-2 pt-1"
            >
              {data.pending_documents.length ? (
                <ul className="divide-y">
                  {data.pending_documents.map((d) => (
                    <li key={d.key}>
                      <Link to={`/leads/${d.lead_id}/documents`} className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-muted/60">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{d.student_name}</p>
                          <p className="truncate text-xs text-muted-foreground">{d.document_title ?? d.document_type}</p>
                        </div>
                        <StatusPill status={d.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="All documents verified" />
              )}
            </SectionCard>

            <SectionCard title="Recent activity" className="lg:col-span-2 2xl:col-span-1" bodyClassName="px-4 pb-3 pt-1">
              {data.recent_activity.length ? (
                <ol className="grid gap-3">
                  {data.recent_activity.map((a) => (
                    <li key={a.activity_id} className="flex gap-3 text-sm">
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', a.activity_type === 'escalated' ? 'bg-brand-500' : 'bg-ink-300')} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2">
                          <Link to={`/leads/${a.lead_id}`} className="font-medium hover:underline">
                            {a.lead_name}
                          </Link>{' '}
                          <span className="text-muted-foreground">{a.summary.charAt(0).toLowerCase() + a.summary.slice(1)}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {a.performer?.name ?? 'System'} · {formatRelative(a.occurred_at, now)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState title="No recent activity" />
              )}
            </SectionCard>
          </div>
        </div>
      )}

      <TaskActionDialog task={completing} mode="complete" open={!!completing} onOpenChange={(o) => !o && setCompleting(null)} />
    </>
  )
}
