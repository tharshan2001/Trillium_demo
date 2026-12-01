import { useEffect, useState } from 'react'
import { ArrowDownUp, Eye, MoreHorizontal, Pencil, Plus, Search, UserPlus, X } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Pill, SourceBadge, StageBadge } from '@/components/common/badges'
import { NativeSelect } from '@/components/common/form'
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pager } from '@/components/common/layout'
import { Can, useAuth } from '@/features/auth/AuthProvider'
import { formatDate } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'
import { useLeads } from '../api'
import { ReassignDialog } from '../assignment/ReassignDialog'
import { MoveStageDialog } from '../pipeline/MoveStageDialog'

const FLAG_LABELS = {
  active: 'Active leads',
  follow_up_due_today: 'Follow-ups due today',
  overdue: 'Overdue follow-ups',
  follow_up_required: 'Follow up required',
  unassigned: 'Awaiting assignment',
  needs_next_action: 'No next action',
  new: 'New leads',
}

const SORTABLE = { name: 'Name', last_contact_at: 'Last Contact', days_in_stage: 'Days in Stage', assigned_to: 'Assigned Staff' }
const SORT_HEAD_WIDTH = { days_in_stage: 'w-16', assigned_to: 'w-20', last_contact_at: 'w-24' }

function SortHead({ column, sort, onSort, className }) {
  return (
    <TableHead className={cn(SORT_HEAD_WIDTH[column], className)}>
      <button type="button" onClick={() => onSort(column)} className="inline-flex items-center gap-1 uppercase hover:text-foreground">
        {SORTABLE[column]}
        <ArrowDownUp className={cn('size-3', sort === column ? 'text-brand-500' : 'opacity-40')} />
      </button>
    </TableHead>
  )
}

export function LeadListPage() {
  const navigate = useNavigate()
  const { can } = useAuth()
  const { data: lookups } = useLookups()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const debouncedSearch = useDebounced(search)
  const [dialog, setDialog] = useState({ type: null, lead: null })

  const filters = {
    search: debouncedSearch,
    program_id: params.get('program_id') ?? '',
    lead_source_id: params.get('lead_source_id') ?? '',
    stage_id: params.get('stage_id') ?? '',
    assigned_to: params.get('assigned_to') ?? '',
    flag: params.get('flag') ?? '',
    scope: params.get('scope') ?? '',
    sort: params.get('sort') ?? 'created_at',
    dir: params.get('dir') ?? 'desc',
    page: Number(params.get('page') ?? 1),
    per_page: 10,
  }
  const { data, isLoading, error, refetch, isFetching } = useLeads(filters)

  const update = (patch) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if ((params.get('search') ?? '') !== debouncedSearch) update({ search: debouncedSearch })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const toggleSort = (column) => {
    if (filters.sort === column) update({ dir: filters.dir === 'asc' ? 'desc' : 'asc', sort: column })
    else update({ sort: column, dir: 'asc' })
  }

  return (
    <>
      <PageHeader
        title="Lead Management"
        description={can('leads.view_all') ? 'All leads across the TVI team.' : 'Leads assigned to you.'}
        actions={
          <Can permission="leads.create">
            <Button onClick={() => navigate('/leads/new')}>
              <Plus /> Add Lead
            </Button>
          </Can>
        }
      />

      <div className="mb-4 grid gap-2 rounded-xl border bg-card p-3 shadow-xs sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,180px))_1fr] xl:grid-cols-[repeat(4,minmax(0,180px))_1fr]">
        <NativeSelect aria-label="Program" value={filters.program_id} onChange={(e) => update({ program_id: e.target.value })}>
          <option value="">All Programs</option>
          {lookups?.programs.map((p) => (
            <option key={p.program_id} value={p.program_id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Lead source" value={filters.lead_source_id} onChange={(e) => update({ lead_source_id: e.target.value })}>
          <option value="">All Sources</option>
          {lookups?.lead_sources.map((s) => (
            <option key={s.source_id} value={s.source_id}>
              {s.source_name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Stage" value={filters.stage_id} onChange={(e) => update({ stage_id: e.target.value })}>
          <option value="">All Statuses</option>
          {lookups?.stages.map((s) => (
            <option key={s.stage_id} value={s.stage_id}>
              {s.stage_name}
            </option>
          ))}
        </NativeSelect>
        {can('leads.view_all') && (
          <NativeSelect aria-label="Assigned staff" value={filters.assigned_to} onChange={(e) => update({ assigned_to: e.target.value })}>
            <option value="">All Staff</option>
            {lookups?.staff.map((s) => (
              <option key={s.user_id} value={s.user_id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        )}
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by Lead ID, name, email or phone…" className="pl-8" aria-label="Search leads" />
        </div>
      </div>

      {(filters.flag || filters.scope === 'mine') && (
        <div className="mb-3 flex flex-wrap gap-2">
          {filters.flag && (
            <button type="button" onClick={() => update({ flag: '' })}>
              <Pill tone="brand" className="h-6 normal-case">
                {FLAG_LABELS[filters.flag] ?? filters.flag} <X className="size-3" />
              </Pill>
            </button>
          )}
          {filters.scope === 'mine' && (
            <button type="button" onClick={() => update({ scope: '' })}>
              <Pill tone="brand" className="h-6 normal-case">
                My assigned leads <X className="size-3" />
              </Pill>
            </button>
          )}
        </div>
      )}

      <div className="rounded-xl border bg-card p-3 shadow-xs">
        {isLoading ? (
          <LoadingBlock />
        ) : error ? (
          <ErrorBlock error={error} onRetry={refetch} />
        ) : data.data.length === 0 ? (
          <EmptyState title="No leads match these filters" description="Try clearing a filter or searching with a different term." />
        ) : (
          <div className={cn('transition-opacity', isFetching && 'opacity-70')}>
            <Table>
              <TableHeader className="bg-muted/50 text-[11px] tracking-wide [&_th]:leading-tight [&_th]:whitespace-normal">
                <TableRow>
                  <SortHead sort={filters.sort} onSort={toggleSort} column="name" />
                  <TableHead className="uppercase">Phone</TableHead>
                  <TableHead className="uppercase">Email</TableHead>
                  <TableHead className="uppercase">Program Interest</TableHead>
                  <SortHead sort={filters.sort} onSort={toggleSort} column="last_contact_at" />
                  <TableHead className="uppercase">Lead Source</TableHead>
                  <TableHead className="uppercase">Status</TableHead>
                  <SortHead sort={filters.sort} onSort={toggleSort} column="assigned_to" />
                  <SortHead sort={filters.sort} onSort={toggleSort} column="days_in_stage" />
                  <TableHead className="text-right uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((lead) => (
                  <TableRow
                    key={lead.lead_id}
                    className={cn('cursor-pointer text-[13px]', lead.follow_up_required && 'bg-brand-50/50')}
                    onClick={() => navigate(`/leads/${lead.lead_id}`)}
                  >
                    <TableCell className="min-w-28 whitespace-normal">
                      <div className="font-medium">{lead.full_name}</div>
                      <div className="text-[11px] text-muted-foreground">{lead.lead_number}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-brand-600">{lead.phone_number}</TableCell>
                    <TableCell className="max-w-44 truncate text-brand-600">{lead.email}</TableCell>
                    <TableCell className="max-w-36 min-w-28 whitespace-normal">{lead.program?.name}</TableCell>
                    <TableCell className="w-24 whitespace-normal">{formatDate(lead.last_contact_at)}</TableCell>
                    <TableCell>
                      <SourceBadge source={lead.source} className="h-auto min-h-5 py-0.5 leading-tight whitespace-normal" />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <StageBadge stage={lead.stage} className="h-auto min-h-5 max-w-32 py-0.5 leading-tight whitespace-normal" />
                        {lead.follow_up_required && <Pill tone="yellow">Follow up</Pill>}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {lead.is_unassigned ? <span className="text-xs text-muted-foreground italic">Unassigned</span> : lead.assignee?.short_name}
                    </TableCell>
                    <TableCell>{lead.days_in_stage}d</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="outline" size="icon-sm" asChild aria-label="View lead">
                              <Link to={`/leads/${lead.lead_id}`}>
                                <Eye />
                              </Link>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>View</TooltipContent>
                        </Tooltip>
                        <Can permission="leads.edit">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button variant="outline" size="icon-sm" asChild aria-label="Edit lead">
                                <Link to={`/leads/${lead.lead_id}/edit`}>
                                  <Pencil />
                                </Link>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Edit</TooltipContent>
                          </Tooltip>
                        </Can>
                        <Can permission="leads.assign">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="icon-sm"
                                aria-label="Reassign lead"
                                className={cn(lead.is_unassigned && 'border-brand-500 text-brand-600')}
                                onClick={() => setDialog({ type: 'reassign', lead })}
                              >
                                <UserPlus />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{lead.is_unassigned ? 'Assign' : 'Reassign'}</TooltipContent>
                          </Tooltip>
                        </Can>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon-sm" aria-label="More actions">
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {can('leads.change_stage') && <DropdownMenuItem onSelect={() => setDialog({ type: 'stage', lead })}>Change stage</DropdownMenuItem>}
                            <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/follow-ups`)}>Follow-ups & activities</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/documents`)}>Documents</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/convert`)}>Convert to application</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager meta={data.meta} label="leads" onPageChange={(page) => update({ page: String(page) })} />
          </div>
        )}
      </div>

      <ReassignDialog lead={dialog.type === 'reassign' ? dialog.lead : null} open={dialog.type === 'reassign'} onOpenChange={(o) => !o && setDialog({ type: null, lead: null })} />
      <MoveStageDialog lead={dialog.type === 'stage' ? dialog.lead : null} open={dialog.type === 'stage'} onOpenChange={(o) => !o && setDialog({ type: null, lead: null })} />
    </>
  )
}
