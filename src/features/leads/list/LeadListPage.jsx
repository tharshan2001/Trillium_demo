import { useEffect, useState } from 'react'
import { ArrowDownUp, Loader2, MoreHorizontal, Plus, Search, X } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { SourceLabel, StageBadge } from '@/components/common/badges'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pager, TabBar, UserAvatar } from '@/components/common/layout'
import { Can, useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDate } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { useApiMutation, useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'
import { useLeads } from '../api'
import { ReassignDialog } from '../assignment/ReassignDialog'
import { MoveStageDialog } from '../pipeline/MoveStageDialog'

const SORTABLE = { name: 'Name', last_contact_at: 'Last contact', days_in_stage: 'In stage' }

function SortHead({ column, sort, dir, onSort, className }) {
  const active = sort === column
  return (
    <TableHead className={className} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(column)} className="inline-flex items-center gap-1 rounded-sm hover:text-foreground">
        {SORTABLE[column]}
        <ArrowDownUp className={cn('size-3', active ? 'text-foreground' : 'opacity-40')} aria-hidden />
      </button>
    </TableHead>
  )
}

function BulkReassignDialog({ leadIds, open, onOpenChange, onDone }) {
  const { data: lookups } = useLookups()
  const [assignedTo, setAssignedTo] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({})
  const bulk = useApiMutation((body) => api.post('/leads/bulk-assign', body), {
    success: (data) => `${data.moved} lead${data.moved === 1 ? '' : 's'} reassigned`,
    onSuccess: () => {
      onDone()
      onOpenChange(false)
    },
    onError: (e) => (e.status === 422 ? setErrors(e.errors) : toast.error(e.message)),
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reassign {leadIds.length} leads</DialogTitle>
          <DialogDescription>Open follow-ups move with each lead. Deadlines and history are kept.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            bulk.mutate({ lead_ids: leadIds, assigned_to: Number(assignedTo) || null, reason })
          }}
        >
          <Field label="Assign to" htmlFor="bulk_assign" required error={errors.assigned_to}>
            <NativeSelect id="bulk_assign" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} invalid={!!errors.assigned_to}>
              <option value="">Select staff member…</option>
              {lookups?.staff.map((s) => (
                <option key={s.user_id} value={s.user_id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Reason" htmlFor="bulk_reason" required error={errors.reason}>
            <CharCounterTextarea id="bulk_reason" maxLength={250} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Workload balancing" />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={bulk.isPending}>
              {bulk.isPending && <Loader2 className="animate-spin" />} Reassign
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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
  const [selected, setSelected] = useState([])
  const [bulkOpen, setBulkOpen] = useState(false)
  const isManager = can('leads.view_all')
  const canBulk = can('leads.assign')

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
    per_page: 25,
  }
  const { data, isLoading, error, refetch, isFetching } = useLeads(filters)

  const update = (patch) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
    setSelected([])
  }

  useEffect(() => {
    if ((params.get('search') ?? '') === debouncedSearch) return
    const next = new URLSearchParams(params)
    if (debouncedSearch) next.set('search', debouncedSearch)
    else next.delete('search')
    next.delete('page')
    setParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const toggleSort = (column) => update({ sort: column, dir: filters.sort === column && filters.dir === 'asc' ? 'desc' : 'asc' })

  const views = [
    { key: 'all', label: isManager ? 'All leads' : 'My leads', patch: { flag: '', scope: '' } },
    ...(isManager ? [{ key: 'mine', label: 'Assigned to me', patch: { flag: '', scope: 'mine' } }] : []),
    { key: 'follow_up_required', label: 'Needs follow-up', patch: { flag: 'follow_up_required', scope: '' } },
    { key: 'new', label: 'New', patch: { flag: 'new', scope: '' } },
    ...(isManager ? [{ key: 'unassigned', label: 'Unassigned', patch: { flag: 'unassigned', scope: '' } }] : []),
    { key: 'needs_next_action', label: 'No next step', patch: { flag: 'needs_next_action', scope: '' } },
  ]
  const activeView =
    filters.scope === 'mine' ? 'mine' : (views.find((v) => v.key !== 'mine' && v.patch.flag === filters.flag)?.key ?? null)
  const hasFilters = filters.program_id || filters.lead_source_id || filters.stage_id || filters.assigned_to || filters.search
  const rows = data?.data ?? []
  const allSelected = rows.length > 0 && rows.every((r) => selected.includes(r.lead_id))

  return (
    <>
      <PageHeader
        title="Leads"
        description={isManager ? 'Every prospective student across the TVI team.' : 'Prospective students assigned to you.'}
        actions={
          <Can permission="leads.create">
            <Button onClick={() => navigate('/leads/new')}>
              <Plus /> Add lead
            </Button>
          </Can>
        }
      />

      <TabBar
        label="Saved views"
        items={views.map((v) => ({ key: v.key, label: v.label }))}
        value={activeView}
        onChange={(key) => update(views.find((v) => v.key === key).patch)}
        className="mb-4"
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-64 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            data-page-search
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone or Lead ID"
            className="bg-white pl-8"
            aria-label="Search leads"
          />
        </div>
        <NativeSelect aria-label="Programme" className="w-44 bg-white" value={filters.program_id} onChange={(e) => update({ program_id: e.target.value })}>
          <option value="">All programmes</option>
          {lookups?.programs.map((p) => (
            <option key={p.program_id} value={p.program_id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Stage" className="w-44 bg-white" value={filters.stage_id} onChange={(e) => update({ stage_id: e.target.value })}>
          <option value="">All stages</option>
          {lookups?.stages.map((s) => (
            <option key={s.stage_id} value={s.stage_id}>
              {s.stage_name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Lead source" className="w-40 bg-white" value={filters.lead_source_id} onChange={(e) => update({ lead_source_id: e.target.value })}>
          <option value="">All sources</option>
          {lookups?.lead_sources.map((s) => (
            <option key={s.source_id} value={s.source_id}>
              {s.source_name}
            </option>
          ))}
        </NativeSelect>
        {isManager && (
          <NativeSelect aria-label="Owner" className="w-40 bg-white" value={filters.assigned_to} onChange={(e) => update({ assigned_to: e.target.value })}>
            <option value="">All owners</option>
            {lookups?.staff.map((s) => (
              <option key={s.user_id} value={s.user_id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        )}
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('')
              update({ program_id: '', lead_source_id: '', stage_id: '', assigned_to: '', search: '' })
            }}
          >
            <X /> Clear
          </Button>
        )}
      </div>

      <div className="rounded-xl border bg-card">
        {isLoading ? (
          <div className="p-4">
            <LoadingBlock rows={8} />
          </div>
        ) : error ? (
          <ErrorBlock error={error} onRetry={refetch} />
        ) : rows.length === 0 ? (
          <EmptyState title="No leads match" description="Clear a filter or try a different search." />
        ) : (
          <div className={cn('transition-opacity', isFetching && 'opacity-70')}>
            <Table>
              <TableHeader className="[&_th]:h-10 [&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground">
                <TableRow>
                  {canBulk && (
                    <TableHead className="w-10 pl-4">
                      <Checkbox
                        aria-label="Select all leads on this page"
                        checked={allSelected}
                        onCheckedChange={(v) => setSelected(v === true ? rows.map((r) => r.lead_id) : [])}
                      />
                    </TableHead>
                  )}
                  <SortHead column="name" sort={filters.sort} dir={filters.dir} onSort={toggleSort} className={cn(!canBulk && 'pl-4')} />
                  <TableHead>Contact</TableHead>
                  <TableHead>Programme</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Owner</TableHead>
                  <SortHead column="last_contact_at" sort={filters.sort} dir={filters.dir} onSort={toggleSort} />
                  <SortHead column="days_in_stage" sort={filters.sort} dir={filters.dir} onSort={toggleSort} />
                  <TableHead className="w-12 pr-4">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((lead) => {
                  const isSelected = selected.includes(lead.lead_id)
                  return (
                    <TableRow key={lead.lead_id} className={cn('text-sm', isSelected && 'bg-ink-50')} data-state={isSelected ? 'selected' : undefined}>
                      {canBulk && (
                        <TableCell className="pl-4">
                          <Checkbox
                            aria-label={`Select ${lead.full_name}`}
                            checked={isSelected}
                            onCheckedChange={(v) => setSelected((s) => (v === true ? [...s, lead.lead_id] : s.filter((id) => id !== lead.lead_id)))}
                          />
                        </TableCell>
                      )}
                      <TableCell className={cn('min-w-40 whitespace-normal', !canBulk && 'pl-4')}>
                        <Link to={`/leads/${lead.lead_id}`} className="font-medium hover:underline">
                          {lead.full_name}
                        </Link>
                        <div className="tabular text-xs text-muted-foreground">{lead.lead_number}</div>
                      </TableCell>
                      <TableCell className="max-w-52">
                        <div className="tabular truncate">{lead.phone_number}</div>
                        <div className="truncate text-xs text-muted-foreground">{lead.email}</div>
                      </TableCell>
                      <TableCell className="max-w-40 min-w-32 whitespace-normal">{lead.program?.name}</TableCell>
                      <TableCell>
                        <StageBadge stage={lead.stage} />
                        {lead.overdue_task_count > 0 ? (
                          <div className="mt-1 text-xs font-medium text-brand-600">Follow-up overdue</div>
                        ) : lead.due_today_count > 0 ? (
                          <div className="mt-1 text-xs text-amber-800">Follow-up due today</div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <SourceLabel source={lead.source} className="text-sm" />
                      </TableCell>
                      <TableCell>
                        {lead.is_unassigned ? (
                          <span className="text-muted-foreground">Unassigned</span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <UserAvatar user={lead.assignee} size="sm" />
                            <span className="whitespace-nowrap">{lead.assignee?.short_name}</span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="tabular whitespace-nowrap text-muted-foreground">{formatDate(lead.last_contact_at, 'MMM d')}</TableCell>
                      <TableCell className="tabular text-muted-foreground">{lead.days_in_stage}d</TableCell>
                      <TableCell className="pr-4">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${lead.full_name}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}`)}>Open</DropdownMenuItem>
                            {can('leads.edit') && <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/edit`)}>Edit details</DropdownMenuItem>}
                            {can('leads.change_stage') && <DropdownMenuItem onSelect={() => setDialog({ type: 'stage', lead })}>Change stage</DropdownMenuItem>}
                            {can('leads.assign') && (
                              <DropdownMenuItem onSelect={() => setDialog({ type: 'reassign', lead })}>{lead.is_unassigned ? 'Assign' : 'Reassign'}</DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/follow-ups`)}>Follow-ups</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/documents`)}>Documents</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}/convert`)}>Convert to application</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            <div className="border-t px-3 pb-3">
              <Pager meta={data.meta} label="leads" onPageChange={(page) => update({ page: String(page) })} />
            </div>
          </div>
        )}
      </div>

      {selected.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          data-surface="dark"
          className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-brand-700 py-2 pr-2 pl-4 text-sm text-white shadow-lg"
        >
          <span className="tabular">{selected.length} selected</span>
          <Button size="sm" onClick={() => setBulkOpen(true)}>
            Reassign
          </Button>
          <Button size="sm" variant="ghost" className="text-white hover:bg-white/10 hover:text-white" onClick={() => setSelected([])}>
            Clear
          </Button>
        </div>
      )}

      <BulkReassignDialog leadIds={selected} open={bulkOpen} onOpenChange={setBulkOpen} onDone={() => setSelected([])} />
      <ReassignDialog lead={dialog.type === 'reassign' ? dialog.lead : null} open={dialog.type === 'reassign'} onOpenChange={(o) => !o && setDialog({ type: null, lead: null })} />
      <MoveStageDialog lead={dialog.type === 'stage' ? dialog.lead : null} open={dialog.type === 'stage'} onOpenChange={(o) => !o && setDialog({ type: null, lead: null })} />
    </>
  )
}
