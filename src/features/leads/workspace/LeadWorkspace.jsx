import { useState } from 'react'
import { ArrowRightLeft, CalendarPlus, Check, FileCheck2, Mail, MoreHorizontal, Pencil, Phone, Search, UserPlus } from 'lucide-react'
import { NavLink, Outlet, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { StageBadge } from '@/components/common/badges'
import { Breadcrumbs, ErrorBlock, LoadingBlock, UserAvatar } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDate, formatDue } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { useClock } from '@/lib/query'
import { cn } from '@/lib/utils'
import { useLead, useLeads } from '../api'
import { ReassignDialog } from '../assignment/ReassignDialog'
import { FollowUpPanel } from '../followups/FollowUpPanel'
import { LogCommunicationDialog } from '../followups/LogCommunicationDialog'
import { TaskActionDialog } from '../followups/TaskActionDialog'
import { MoveStageDialog } from '../pipeline/MoveStageDialog'
import { StageStepper } from './StageStepper'

function MasterList({ activeId }) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debounced = useDebounced(search)
  const { data } = useLeads({ search: debounced, per_page: 40, sort: 'created_at', dir: 'desc' })
  return (
    <aside className="hidden w-64 shrink-0 flex-col self-start rounded-xl border bg-card 2xl:flex" aria-label="Leads">
      <div className="border-b p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a lead" className="h-8 pl-8 text-sm" aria-label="Find a lead" />
        </div>
      </div>
      <ul className="scrollbar-thin max-h-[calc(100dvh-200px)] overflow-y-auto p-1.5">
        {data?.data.map((lead) => {
          const active = lead.lead_id === Number(activeId)
          return (
            <li key={lead.lead_id}>
              <button
                type="button"
                onClick={() => navigate(`/leads/${lead.lead_id}`)}
                aria-current={active ? 'page' : undefined}
                className={cn('flex w-full flex-col gap-0.5 rounded-md px-2.5 py-2 text-left hover:bg-muted/70', active && 'bg-ink-50 ring-1 ring-ink-200')}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{lead.full_name}</span>
                  {lead.overdue_task_count > 0 && <span className="size-1.5 shrink-0 rounded-full bg-brand-500" aria-label="Has overdue follow-ups" />}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {lead.stage.stage_name} · {lead.program?.name}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {data && <p className="border-t px-3 py-2 text-xs text-muted-foreground">{data.meta.total} leads</p>}
    </aside>
  )
}

function NextStepBar({ lead, onSchedule, onComplete, canManage }) {
  const { now } = useClock()
  const next = lead.next_follow_up
  if (!lead.is_active && !next) return null
  const overdue = next && Date.parse(next.due_at) < now
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-2.5', overdue ? 'border-brand-200 bg-brand-50' : 'bg-white')}>
      <span className="text-xs font-medium text-muted-foreground">Next step</span>
      {next ? (
        <>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{next.subject}</span>
          <span className={cn('tabular text-sm', overdue ? 'font-medium text-brand-700' : 'text-muted-foreground')}>{formatDue(next.due_at, now)}</span>
          {canManage && (
            <Button size="sm" variant="outline" className="bg-white" onClick={() => onComplete(next)}>
              <Check /> Done
            </Button>
          )}
        </>
      ) : (
        <>
          <span className="min-w-0 flex-1 text-sm text-muted-foreground">No next step is scheduled for this lead.</span>
          {canManage && (
            <Button size="sm" variant="outline" onClick={onSchedule}>
              <CalendarPlus /> Schedule
            </Button>
          )}
        </>
      )}
    </div>
  )
}

export function LeadWorkspace() {
  const { leadId } = useParams()
  const navigate = useNavigate()
  const { can } = useAuth()
  const { data: lead, isLoading, error, refetch } = useLead(leadId)
  const [dialog, setDialog] = useState(null)
  const [stageTarget, setStageTarget] = useState(null)
  const [commType, setCommType] = useState('Phone')
  const [completing, setCompleting] = useState(null)

  const openLog = (type) => {
    setCommType(type)
    setDialog('log')
  }
  const openStage = (code = null) => {
    setStageTarget(code)
    setDialog('stage')
  }
  const canStage = can('leads.change_stage') || can('leads.confirm_start')

  const tabs = lead
    ? [
        { to: '', label: 'Overview', end: true },
        { to: 'follow-ups', label: 'Follow-ups', count: lead.open_task_count },
        { to: 'documents', label: 'Documents', count: `${lead.documents.verified}/${lead.documents.total}` },
        { to: 'history', label: 'History' },
        { to: 'convert', label: lead.application ? 'Application' : 'Convert to application' },
      ]
    : []

  return (
    <div className="flex gap-6">
      <MasterList activeId={leadId} />
      <div className="min-w-0 flex-1">
        <Breadcrumbs items={[{ label: 'Lead Management', to: '/leads' }, { label: lead?.full_name ?? 'Lead' }]} className="mb-3" />
        {isLoading ? (
          <LoadingBlock rows={5} />
        ) : error ? (
          <div className="rounded-xl border bg-card">
            <ErrorBlock error={error} onRetry={refetch} />
          </div>
        ) : (
          <>
            <header className="grid gap-4">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-[22px] leading-tight font-semibold tracking-tight">{lead.full_name}</h1>
                    <StageBadge stage={lead.stage} />
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                    <span className="tabular">{lead.lead_number}</span>
                    <span aria-hidden>·</span>
                    <span>{lead.program?.name}</span>
                    <span aria-hidden>·</span>
                    <span>{lead.source?.source_name}</span>
                    <span aria-hidden>·</span>
                    <span>Added {formatDate(lead.created_at)}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="mr-1 hidden items-center gap-2 text-sm md:flex" title="Assigned staff">
                    <UserAvatar user={lead.assignee} size="sm" />
                    <span className="text-muted-foreground">{lead.is_unassigned ? 'Awaiting assignment' : lead.assignee?.name}</span>
                  </span>
                  {can('communications.log') && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => openLog('Phone')}>
                        <Phone /> Log call
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openLog('Email')}>
                        <Mail /> Log email
                      </Button>
                    </>
                  )}
                  {can('tasks.manage') && (
                    <Button size="sm" onClick={() => setDialog('followup')}>
                      <CalendarPlus /> Add follow-up
                    </Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="icon-sm" aria-label="More lead actions">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      {can('leads.edit') && (
                        <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/edit`)}>
                          <Pencil /> Edit details
                        </DropdownMenuItem>
                      )}
                      {canStage && (
                        <DropdownMenuItem onSelect={() => openStage()}>
                          <ArrowRightLeft /> Change stage
                        </DropdownMenuItem>
                      )}
                      {can('leads.assign') && (
                        <DropdownMenuItem onSelect={() => setDialog('reassign')}>
                          <UserPlus /> {lead.is_unassigned ? 'Assign' : 'Reassign'}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/documents`)}>
                        <FileCheck2 /> Documents ({lead.documents.verified}/{lead.documents.total} verified)
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <StageStepper lead={lead} canChange={canStage} onSelect={openStage} />
              <NextStepBar lead={lead} canManage={can('tasks.manage')} onSchedule={() => setDialog('followup-prompt')} onComplete={setCompleting} />
            </header>

            <nav className="scrollbar-thin mt-5 flex gap-1 overflow-x-auto border-b" aria-label="Lead sections">
              {tabs.map(({ to, label, end, count }) => (
                <NavLink
                  key={label}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      '-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                      isActive ? 'border-brand-500 text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                    )
                  }
                >
                  {label}
                  {count !== undefined && <span className="tabular rounded-md bg-ink-50 px-1.5 text-xs text-ink-600">{count}</span>}
                </NavLink>
              ))}
            </nav>
            <div className="pt-5">
              <Outlet context={{ lead, openDialog: setDialog, openLog, openStage }} />
            </div>

            <MoveStageDialog lead={lead} initialStage={stageTarget} open={dialog === 'stage'} onOpenChange={(o) => !o && setDialog(null)} />
            <ReassignDialog lead={lead} open={dialog === 'reassign'} onOpenChange={(o) => !o && setDialog(null)} />
            <LogCommunicationDialog
              lead={lead}
              initialType={commType}
              open={dialog === 'log'}
              onOpenChange={(o) => !o && setDialog(null)}
              onPromptNextAction={() => setDialog('followup-prompt')}
            />
            <FollowUpPanel
              lead={lead}
              open={dialog === 'followup' || dialog === 'followup-prompt'}
              prompt={dialog === 'followup-prompt'}
              onOpenChange={(o) => !o && setDialog(null)}
            />
            <TaskActionDialog
              task={completing}
              mode="complete"
              open={!!completing}
              onOpenChange={(o) => !o && setCompleting(null)}
              onPromptNextAction={() => setDialog('followup-prompt')}
            />
          </>
        )}
      </div>
    </div>
  )
}
