import { useState } from 'react'
import { ArrowRightLeft, CalendarPlus, FileText, History, LayoutGrid, ListTodo, Mail, MoreHorizontal, Pencil, Phone, Search, User, UserPlus } from 'lucide-react'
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
import { ErrorBlock, LoadingBlock, PageHeader } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { useDebounced } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { useLead, useLeads } from '../api'
import { ReassignDialog } from '../assignment/ReassignDialog'
import { FollowUpPanel } from '../followups/FollowUpPanel'
import { LogCommunicationDialog } from '../followups/LogCommunicationDialog'
import { MoveStageDialog } from '../pipeline/MoveStageDialog'

const TABS = [
  { to: '', label: 'Overview', icon: LayoutGrid, end: true },
  { to: 'follow-ups', label: 'Follow-Ups & Activities', icon: ListTodo },
  { to: 'documents', label: 'Documents', icon: FileText },
  { to: 'history', label: 'History', icon: History },
  { to: 'convert', label: 'Convert to Application', icon: ArrowRightLeft },
]

function MasterList({ activeId }) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debounced = useDebounced(search)
  const { data } = useLeads({ search: debounced, per_page: 40, sort: 'created_at', dir: 'desc' })
  return (
    <aside className="hidden w-64 shrink-0 flex-col rounded-xl border bg-card shadow-xs xl:flex">
      <div className="border-b p-3">
        <p className="mb-2 text-sm font-semibold">Leads</p>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search lead by name, email or phone…" className="h-8 pl-8 text-xs" aria-label="Search leads" />
        </div>
      </div>
      <ul className="scrollbar-thin max-h-[calc(100dvh-220px)] flex-1 overflow-y-auto">
        {data?.data.map((lead) => (
          <li key={lead.lead_id}>
            <button
              type="button"
              onClick={() => navigate(`/leads/${lead.lead_id}`)}
              className={cn(
                'flex w-full items-start justify-between gap-2 border-b border-l-2 border-l-transparent px-3 py-2.5 text-left hover:bg-muted/50',
                lead.lead_id === Number(activeId) && 'border-l-brand-500 bg-brand-50',
              )}
            >
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{lead.full_name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{lead.program?.name}</span>
              </span>
              <StageBadge stage={lead.stage} className="max-w-28 truncate text-[9px]" />
            </button>
          </li>
        ))}
      </ul>
      {data && <p className="border-t px-3 py-2 text-[11px] text-muted-foreground">Showing {data.data.length} of {data.meta.total} leads</p>}
    </aside>
  )
}

export function LeadWorkspace() {
  const { leadId } = useParams()
  const navigate = useNavigate()
  const { can } = useAuth()
  const { data: lead, isLoading, error, refetch } = useLead(leadId)
  const [dialog, setDialog] = useState(null)
  const [commType, setCommType] = useState('Phone')

  const openLog = (type) => {
    setCommType(type)
    setDialog('log')
  }

  return (
    <>
      <PageHeader
        title="Lead Details"
        breadcrumbs={[{ label: 'Lead Management', to: '/leads' }, { label: lead?.full_name ?? 'Lead' }]}
        className="mb-4"
      />
      <div className="flex gap-4">
        <MasterList activeId={leadId} />
        <div className="min-w-0 flex-1">
          {isLoading ? (
            <LoadingBlock />
          ) : error ? (
            <div className="rounded-xl border bg-card">
              <ErrorBlock error={error} onRetry={refetch} />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-brand-100 bg-brand-50/70 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-white text-brand-500 ring-1 ring-brand-100">
                    <User className="size-5" />
                  </span>
                  <div>
                    <p className="font-semibold">{lead.full_name}</p>
                    <p className="text-xs text-muted-foreground">Lead ID: {lead.lead_number}</p>
                  </div>
                </div>
                <HeaderStat label="Program Interest">{lead.program?.name}</HeaderStat>
                <HeaderStat label="Status">
                  <StageBadge stage={lead.stage} />
                </HeaderStat>
                <HeaderStat label="Assigned Staff">{lead.is_unassigned ? 'Awaiting assignment' : lead.assignee?.short_name}</HeaderStat>
                <div className="ml-auto flex items-center gap-2">
                  {can('communications.log') && (
                    <>
                      <Button variant="outline" size="sm" className="bg-white" onClick={() => openLog('Phone')}>
                        <Phone /> Call
                      </Button>
                      <Button variant="outline" size="sm" className="bg-white" onClick={() => openLog('Email')}>
                        <Mail /> Email
                      </Button>
                    </>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="icon-sm" className="bg-white" aria-label="More lead actions">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      {can('leads.edit') && (
                        <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/edit`)}>
                          <Pencil /> Edit lead
                        </DropdownMenuItem>
                      )}
                      {(can('leads.change_stage') || can('leads.confirm_start')) && (
                        <DropdownMenuItem onSelect={() => setDialog('stage')}>
                          <ArrowRightLeft /> Change stage
                        </DropdownMenuItem>
                      )}
                      {can('leads.assign') && (
                        <DropdownMenuItem onSelect={() => setDialog('reassign')}>
                          <UserPlus /> {lead.is_unassigned ? 'Assign' : 'Reassign'}
                        </DropdownMenuItem>
                      )}
                      {can('tasks.manage') && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => setDialog('followup')}>
                            <CalendarPlus /> Add follow-up
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <nav className="scrollbar-thin mt-3 flex gap-1 overflow-x-auto border-b" aria-label="Lead sections">
                {TABS.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={label}
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cn(
                        '-mb-px flex shrink-0 items-center gap-1.5 rounded-t-lg border-b-2 border-transparent px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground',
                        isActive && 'border-brand-500 bg-brand-500 text-white hover:text-white',
                      )
                    }
                  >
                    <Icon className="size-4" /> {label}
                  </NavLink>
                ))}
              </nav>
              <div className="pt-4">
                <Outlet context={{ lead, openDialog: setDialog, openLog }} />
              </div>

              <MoveStageDialog lead={lead} open={dialog === 'stage'} onOpenChange={(o) => !o && setDialog(null)} />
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
            </>
          )}
        </div>
      </div>
    </>
  )
}

function HeaderStat({ label, children }) {
  return (
    <div className="border-l border-brand-200 pl-4 text-sm">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <div className="font-medium">{children}</div>
    </div>
  )
}
