import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  CloudUpload,
  Construction,
  FileClock,
  FileSignature,
  FileText,
  History,
  Info,
  TriangleAlert,
  UserPlus,
  Users,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Pill, StageBadge, StatusPill } from '@/components/common/badges'
import { NativeSelect } from '@/components/common/form'
import { EmptyState, ErrorBlock, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { TaskActionDialog } from '@/features/leads/followups/TaskActionDialog'
import { api } from '@/lib/api-client'
import { ROLE_LABELS } from '@/lib/constants'
import { formatDate, formatRelative, greeting } from '@/lib/format'
import { useClock } from '@/lib/query'
import { cn } from '@/lib/utils'
import { ActionItemsTable } from './ActionItemsTable'

function SummaryCard({ label, value, icon: Icon, to, tone }) {
  return (
    <Link to={to} className="group rounded-xl border bg-card p-4 shadow-xs transition hover:border-brand-200 hover:shadow-sm">
      <Icon className={cn('size-6', tone === 'red' ? 'text-red-600' : 'text-brand-500')} />
      <p className="mt-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="text-3xl font-bold">{value}</p>
    </Link>
  )
}

function PipelineStrip({ stages, total }) {
  const ref = useRef(null)
  const [progress, setProgress] = useState(0)
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * 360, behavior: 'smooth' })
  const onScroll = () => {
    const el = ref.current
    if (el) setProgress(el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth))
  }
  return (
    <SectionCard
      title="ADMISSIONS PIPELINE"
      actions={
        <span className="flex items-center gap-1 text-sm font-semibold">
          <Info className="size-4 text-muted-foreground" /> Total Leads: {total}
        </span>
      }
    >
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon-sm" className="shrink-0 rounded-full" onClick={() => scroll(-1)} aria-label="Scroll pipeline left">
          <ChevronLeft />
        </Button>
        <div ref={ref} onScroll={onScroll} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
          {stages.map((stage, i) => (
            <div key={stage.stage_id} className="flex shrink-0 items-center gap-1">
              {i > 0 && <ChevronRight className="size-4 text-brand-200" />}
              <Link
                to={`/leads?stage_id=${stage.stage_id}`}
                className="flex h-[68px] w-[92px] flex-col items-center justify-center rounded-lg bg-muted/70 px-1 text-center transition hover:bg-brand-50"
              >
                <span className="text-[11px] leading-tight font-semibold">{stage.stage_name}</span>
                <span className="mt-1 text-xl font-bold">{stage.count}</span>
              </Link>
            </div>
          ))}
        </div>
        <Button variant="outline" size="icon-sm" className="shrink-0 rounded-full text-brand-600" onClick={() => scroll(1)} aria-label="Scroll pipeline right">
          <ChevronRight />
        </Button>
      </div>
      <div className="mx-10 mt-3 h-1.5 rounded-full bg-muted">
        <div className="h-full w-1/3 rounded-full bg-brand-500 transition-[margin]" style={{ marginLeft: `${progress * 66.6}%` }} />
      </div>
    </SectionCard>
  )
}

const ACTIVITY_ICONS = {
  application_created: FileText,
  application_updated: FileText,
  document_uploaded: CloudUpload,
  document_replaced: CloudUpload,
  escalated: TriangleAlert,
  lead_created: Users,
  stage_changed: FileText,
  assigned: UserPlus,
}

function LimitedDashboard({ user }) {
  return (
    <SectionCard>
      <EmptyState
        icon={Construction}
        title={`${ROLE_LABELS[user.role]} workspace is coming in a later release`}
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
  const navigate = useNavigate()
  const { now } = useClock()
  const [view, setView] = useState(can('dashboard.team_view') ? 'team' : 'mine')
  const [completing, setCompleting] = useState(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', view],
    queryFn: () => api.get('/dashboard', { view }),
  })

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            {greeting(now)}, {user.name}
          </h1>
          <p className="text-sm text-muted-foreground">{formatDate(now, 'EEEE, MMMM d, yyyy')}</p>
        </div>
        {!data?.limited && (
          <div className="flex items-center gap-2">
            {can('dashboard.team_view') ? (
              <NativeSelect aria-label="Dashboard view" value={view} onChange={(e) => setView(e.target.value)} className="h-9 w-56 font-semibold">
                <option value="team">Team View</option>
                <option value="mine">My Assigned Applicants</option>
              </NativeSelect>
            ) : (
              <Pill tone="neutral" className="h-9 px-3 text-xs normal-case">
                My Assigned Applicants
              </Pill>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : data.limited ? (
        <LimitedDashboard user={user} />
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <SummaryCard label="Active Leads" value={data.summary.active_leads} icon={Users} to={`/leads?flag=active${view === 'mine' ? '&scope=mine' : ''}`} />
            <SummaryCard label="Pending Applications" value={data.summary.pending_applications} icon={FileText} to="/action-centre" />
            <SummaryCard label="Follow-ups Due Today" value={data.summary.follow_ups_due_today} icon={Bell} to={`/tasks?when=today&scope=${view}`} />
            <SummaryCard label="Overdue Tasks" value={data.summary.overdue_tasks} icon={AlertTriangle} to={`/tasks?when=overdue&scope=${view}`} tone="red" />
            <SummaryCard label="LOAs Pending" value={data.summary.loas_pending} icon={ClipboardList} to="/leads?stage_id=7" />
          </div>

          <PipelineStrip stages={data.pipeline} total={data.total_leads} />

          <div className="grid gap-4 xl:grid-cols-2">
            <SectionCard
              title="TODAY'S TASKS"
              actions={
                <Link to={`/tasks?when=today&scope=${view}`} className="text-xs font-semibold text-brand-600 hover:underline">
                  View all ({data.today_tasks_total})
                </Link>
              }
            >
              {data.today_tasks.length ? (
                <ul className="grid gap-2">
                  {data.today_tasks.map((task) => {
                    const done = task.status === 'Completed'
                    return (
                      <li
                        key={task.task_id}
                        className={cn('flex items-center gap-3 rounded-lg border-l-[3px] bg-muted/40 px-3 py-2', done ? 'border-l-transparent' : 'border-l-brand-500 bg-brand-50/50')}
                      >
                        <div className="min-w-0 flex-1">
                          <button type="button" onClick={() => navigate(`/leads/${task.lead_id}/follow-ups`)} className={cn('block truncate text-left text-[13px] font-medium', done && 'text-muted-foreground line-through')}>
                            {task.subject}
                            {!task.subject.includes(task.lead.full_name.split(' ')[0]) && ` – ${task.lead.full_name}`}
                          </button>
                          <p className="text-[11px] text-muted-foreground">
                            {task.assignee?.short_name} · Due {formatDate(task.due_at)}
                          </p>
                        </div>
                        <StatusPill status={done ? 'Completed' : task.is_overdue ? 'Overdue' : task.status} />
                        {!done && can('tasks.manage') && (
                          <Button size="xs" onClick={() => setCompleting(task)}>
                            Complete
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <EmptyState title="No tasks due today" />
              )}
            </SectionCard>

            <SectionCard
              title="RECENT LEADS"
              actions={
                <Link to="/leads?sort=created_at&dir=desc" className="text-xs font-semibold text-brand-600 hover:underline">
                  View all
                </Link>
              }
            >
              {data.new_leads.length ? (
                <ul className="divide-y">
                  {data.new_leads.map((lead) => (
                    <li key={lead.lead_id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold">{lead.full_name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {lead.program?.name} · {lead.phone_number} · {lead.is_unassigned ? 'Unassigned' : lead.assignee?.short_name} · {formatRelative(lead.created_at, now)}
                        </p>
                      </div>
                      <StageBadge stage={lead.stage} />
                      <Link to={`/leads/${lead.lead_id}`} className="text-xs font-semibold text-brand-600 hover:underline">
                        View
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No new leads" />
              )}
            </SectionCard>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <SectionCard
              title="APPLICANTS REQUIRING ACTION"
              icon={ClipboardCheck}
              actions={
                <Link to="/action-centre" className="text-xs font-semibold text-brand-600 hover:underline">
                  View all ({data.action_items_total}) ›
                </Link>
              }
              bodyClassName="p-2"
            >
              {data.action_items.length ? <ActionItemsTable items={data.action_items} compact /> : <EmptyState title="Nothing needs attention" />}
            </SectionCard>
            <div className="grid content-start gap-4">
              <SectionCard title="PENDING APPLICATIONS" icon={FileClock}>
                <ul className="grid gap-2">
                  {data.pending_applications.map((p) => (
                    <li key={p.status} className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
                      {p.label}
                      <span className="text-xl font-bold text-brand-500">{p.count}</span>
                    </li>
                  ))}
                </ul>
              </SectionCard>
              <SectionCard title="PENDING DOCUMENTS" icon={FileSignature} description={`${data.pending_documents_total} need attention`}>
                {data.pending_documents.length ? (
                  <ul className="divide-y">
                    {data.pending_documents.map((d) => (
                      <li key={d.key} className="flex items-center gap-2 py-2 text-[13px]">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{d.student_name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">{d.document_title ?? d.document_type}</p>
                        </div>
                        <StatusPill status={d.status} />
                        <Link to={`/leads/${d.lead_id}/documents`} className="text-xs font-semibold text-brand-600 hover:underline">
                          View
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="All documents are verified" />
                )}
              </SectionCard>
            </div>
          </div>

          <SectionCard title="RECENT ACTIVITY" icon={History}>
            {data.recent_activity.length ? (
              <ul className="divide-y">
                {data.recent_activity.map((a) => {
                  const Icon = ACTIVITY_ICONS[a.activity_type] ?? FileText
                  return (
                    <li key={a.activity_id}>
                      <Link to={`/leads/${a.lead_id}`} className="flex items-center gap-3 py-2.5 text-[13px] hover:text-brand-600">
                        <Icon className={cn('size-5 shrink-0', a.activity_type === 'escalated' ? 'text-red-600' : 'text-brand-500')} />
                        <span className="flex-1 font-medium">
                          {a.lead_name}: {a.summary}
                        </span>
                        <span className="text-xs text-muted-foreground">{formatRelative(a.occurred_at, now)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <EmptyState title="No recent activity" />
            )}
          </SectionCard>
        </div>
      )}

      <TaskActionDialog task={completing} mode="complete" open={!!completing} onOpenChange={(o) => !o && setCompleting(null)} />
    </>
  )
}
