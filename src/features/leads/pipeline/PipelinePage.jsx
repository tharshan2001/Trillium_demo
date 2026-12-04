import { useState } from 'react'
import { DndContext, DragOverlay, PointerSensor, KeyboardSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { ArrowRight, BellRing, ChevronDown, ChevronRight, CircleX, FileText, GraduationCap, History, Layers, LayoutGrid, List, Search, Tag, User, Users } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pill, SourceBadge, StageBadge } from '@/components/common/badges'
import { EmptyState, ErrorBlock, KpiCard, LoadingBlock, PageHeader, Pager, SectionCard, UserAvatar } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDateTime } from '@/lib/format'
import { useLookups } from '@/lib/query'
import { useDebounced } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { usePipeline, useStageChanges } from '../api'
import { MoveStageDialog } from './MoveStageDialog'

function LeadCard({ lead, onMove, canMove, dragging = false }) {
  const navigate = useNavigate()
  return (
    <div
      className={cn(
        'rounded-lg border bg-white p-2.5 text-left shadow-xs transition hover:border-brand-200',
        lead.follow_up_required && 'border-l-2 border-l-amber-400',
        dragging && 'rotate-1 shadow-lg ring-2 ring-brand-500',
      )}
    >
      <button type="button" className="block w-full text-left" onClick={() => navigate(`/leads/${lead.lead_id}`)}>
        <p className="truncate text-[13px] font-semibold">{lead.full_name}</p>
        <p className="truncate text-[11px] text-muted-foreground">{lead.program?.name}</p>
      </button>
      <div className="mt-2 flex items-center gap-1.5">
        <SourceBadge source={lead.source} className="max-w-24 truncate text-[9px]" />
        <UserAvatar user={lead.assignee} size="sm" className={cn(lead.is_unassigned && 'bg-zinc-400')} />
        <span className="ml-auto text-[11px] text-muted-foreground">{lead.days_in_stage}d</span>
      </div>
      {lead.follow_up_required && <Pill tone="yellow" className="mt-1.5 text-[9px]">Follow up</Pill>}
      {canMove && (
        <Button variant="ghost" size="xs" className="mt-1.5 h-6 w-full bg-brand-50 text-brand-600 hover:bg-brand-100" onClick={() => onMove(lead)}>
          Move <ChevronRight />
        </Button>
      )}
    </div>
  )
}

function DraggableCard({ lead, onMove, canMove }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.lead_id, data: { lead }, disabled: !canMove })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={cn('touch-none', isDragging && 'opacity-40')}>
      <LeadCard lead={lead} onMove={onMove} canMove={canMove} />
    </div>
  )
}

function Column({ column, onMove, canMove }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.stage.stage_code })
  return (
    <div ref={setNodeRef} className={cn('flex w-60 shrink-0 flex-col rounded-xl border bg-muted/40 transition-colors', isOver && 'border-brand-500 bg-brand-50')}>
      <div className="flex items-center justify-between px-3 py-2.5">
        <p className="text-[13px] font-semibold">{column.stage.stage_name}</p>
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1.5 text-[10px] font-bold text-white">{column.count}</span>
      </div>
      <div className="scrollbar-thin grid max-h-[520px] content-start gap-2 overflow-y-auto px-2 pb-2">
        {column.leads.map((lead) => (
          <DraggableCard key={lead.lead_id} lead={lead} onMove={onMove} canMove={canMove} />
        ))}
        {column.count > column.leads.length && (
          <Link to={`/leads?stage_id=${column.stage.stage_id}`} className="py-1 text-center text-xs font-medium text-brand-600 hover:underline">
            View all {column.count}
          </Link>
        )}
        {column.count === 0 && <p className="py-6 text-center text-xs text-muted-foreground">No leads</p>}
      </div>
    </div>
  )
}

function RecentStageChanges() {
  const { data: lookups } = useLookups()
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState(false)
  const { data, isLoading } = useStageChanges({ per_page: expanded ? 10 : 5, page })
  return (
    <SectionCard
      title="Recent Stage Changes"
      icon={History}
      actions={
        <Button variant="link" size="xs" onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Show less' : 'View Full History'} <ChevronRight />
        </Button>
      }
    >
      {isLoading ? (
        <LoadingBlock />
      ) : !data?.data.length ? (
        <EmptyState title="No stage changes yet" />
      ) : (
        <>
          <Table>
            <TableHeader className="bg-muted/50 text-[11px] uppercase">
              <TableRow>
                <TableHead>Lead</TableHead>
                <TableHead>Program</TableHead>
                <TableHead>Stage Change</TableHead>
                <TableHead>Changed By</TableHead>
                <TableHead>Date &amp; Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((h) => (
                <TableRow key={h.history_id} className="text-[13px]">
                  <TableCell className="font-medium">
                    <Link to={`/leads/${h.lead.lead_id}`} className="hover:text-brand-600">
                      {h.lead.full_name}
                    </Link>
                  </TableCell>
                  <TableCell>{lookups?.programs.find((p) => p.program_id === h.lead.program_id)?.name}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1.5">
                      <StageBadge stage={h.from_stage} />
                      <ArrowRight className="size-3 text-muted-foreground" />
                      <StageBadge stage={h.to_stage} />
                    </span>
                  </TableCell>
                  <TableCell>{h.changed_by_user?.name ?? 'System'}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDateTime(h.changed_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {expanded && <Pager meta={data.meta} label="changes" onPageChange={setPage} />}
        </>
      )}
    </SectionCard>
  )
}

/** A pipeline filter in the client design: icon, field name and the selected value. */
function FilterSelect({ icon: Icon, label, value, onChange, children }) {
  return (
    <div className="relative h-12 min-w-36 rounded-xl border bg-card shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 sm:w-38">
      <Icon className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2" />
      <span aria-hidden className="pointer-events-none absolute top-1.5 left-10 text-[11px] font-semibold">
        {label}
      </span>
      <select aria-label={label} value={value} onChange={onChange} className="size-full cursor-pointer appearance-none truncate rounded-xl bg-transparent pt-4 pr-8 pl-10 text-xs text-muted-foreground outline-none">
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
    </div>
  )
}

export function PipelinePage() {
  const { user, can } = useAuth()
  const { data: lookups } = useLookups()
  // Counsellors only see their own leads, so they can only filter by themselves.
  const staffOptions = (lookups?.staff ?? []).filter((s) => can('leads.view_all') || s.user_id === user.user_id)
  const [view, setView] = useState('kanban')
  const [search, setSearch] = useState('')
  const debounced = useDebounced(search)
  const [filters, setFilters] = useState({ program_id: '', stage_id: '', lead_source_id: '', assigned_to: '', flag: '' })
  const [move, setMove] = useState({ lead: null, stage: null })
  const [activeLead, setActiveLead] = useState(null)
  const { data, isLoading, error, refetch } = usePipeline({ ...filters, search: debounced })
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor))
  const canMove = can('leads.change_stage')
  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))
  const columns = (data?.columns ?? []).filter((c) => !filters.stage_id || c.stage.stage_id === Number(filters.stage_id))
  const listRows = columns.flatMap((c) => c.leads)

  return (
    <>
      <PageHeader title="Lead Pipeline Management" description="Track and manage prospect progression across recruitment stages." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-32 flex-1 basis-0">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search leads (name, email, phone, program…)" className="h-12 rounded-xl bg-card pl-10 shadow-xs" aria-label="Search leads" />
        </div>
        <FilterSelect icon={GraduationCap} label="Program" value={filters.program_id} onChange={setFilter('program_id')}>
          <option value="">All Programs</option>
          {lookups?.programs.map((p) => (
            <option key={p.program_id} value={p.program_id}>
              {p.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect icon={Layers} label="Pipeline Stage" value={filters.stage_id} onChange={setFilter('stage_id')}>
          <option value="">All Stages</option>
          {lookups?.stages.map((s) => (
            <option key={s.stage_id} value={s.stage_id}>
              {s.stage_name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect icon={Tag} label="Lead Source" value={filters.lead_source_id} onChange={setFilter('lead_source_id')}>
          <option value="">All Sources</option>
          {lookups?.lead_sources.map((s) => (
            <option key={s.source_id} value={s.source_id}>
              {s.source_name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect icon={User} label="Assigned Staff" value={filters.assigned_to} onChange={setFilter('assigned_to')}>
          <option value="">All Staff</option>
          {staffOptions.map((s) => (
            <option key={s.user_id} value={s.user_id}>
              {s.name}
            </option>
          ))}
        </FilterSelect>
        <div className="ml-auto flex h-12 items-center rounded-xl border bg-card p-1 shadow-xs">
          {[
            ['kanban', 'Kanban', LayoutGrid],
            ['list', 'List', List],
          ].map(([key, label, Icon]) => (
            <Button key={key} className="h-10 px-3" variant={view === key ? 'default' : 'ghost'} onClick={() => setView(key)} aria-pressed={view === key}>
              <Icon /> {label}
            </Button>
          ))}
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Total Leads" value={data?.kpis.total} icon={Users} active={!filters.flag} onClick={() => setFilters((f) => ({ ...f, flag: '' }))} />
        <KpiCard
          label="Follow Up Required"
          value={data?.kpis.follow_up_required}
          icon={BellRing}
          active={filters.flag === 'follow_up_required'}
          onClick={() => setFilters((f) => ({ ...f, flag: f.flag === 'follow_up_required' ? '' : 'follow_up_required' }))}
        />
        <KpiCard label="Application Started" value={data?.kpis.application_started} icon={FileText} />
        <KpiCard label="Enrolled" value={data?.kpis.enrolled} icon={GraduationCap} tone="green" />
        <KpiCard label="Lost / Inactive" value={data?.kpis.lost_inactive} icon={CircleX} tone="gray" />
      </div>
      {filters.flag && (
        <button type="button" className="mb-3" onClick={() => setFilters((f) => ({ ...f, flag: '' }))}>
          <Pill tone="brand" className="h-6 normal-case">
            Showing leads that need follow-up today or are overdue · clear
          </Pill>
        </button>
      )}

      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : view === 'kanban' ? (
        <DndContext
          sensors={sensors}
          onDragStart={(e) => setActiveLead(e.active.data.current.lead)}
          onDragCancel={() => setActiveLead(null)}
          onDragEnd={(e) => {
            setActiveLead(null)
            const lead = e.active.data.current?.lead
            if (lead && e.over && e.over.id !== lead.stage.stage_code) setMove({ lead, stage: e.over.id })
          }}
        >
          <div className="scrollbar-thin mb-4 flex gap-3 overflow-x-auto pb-3">
            {columns.map((column) => (
              <Column key={column.stage.stage_id} column={column} canMove={canMove} onMove={(lead) => setMove({ lead, stage: null })} />
            ))}
          </div>
          <DragOverlay>{activeLead && <LeadCard lead={activeLead} canMove={false} dragging />}</DragOverlay>
        </DndContext>
      ) : (
        <SectionCard className="mb-4" bodyClassName="p-3">
          <Table>
            <TableHeader className="bg-muted/50 text-[11px] uppercase">
              <TableRow>
                <TableHead>Lead</TableHead>
                <TableHead>Program</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Assigned Counsellor</TableHead>
                <TableHead>Days</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {listRows.map((lead) => (
                <TableRow key={lead.lead_id} className="text-[13px]">
                  <TableCell className="font-medium">
                    <Link to={`/leads/${lead.lead_id}`} className="hover:text-brand-600">
                      {lead.full_name}
                    </Link>
                  </TableCell>
                  <TableCell>{lead.program?.name}</TableCell>
                  <TableCell>
                    <SourceBadge source={lead.source} />
                  </TableCell>
                  <TableCell>
                    <StageBadge stage={lead.stage} />
                  </TableCell>
                  <TableCell>{lead.is_unassigned ? 'Unassigned' : lead.assignee?.short_name}</TableCell>
                  <TableCell>{lead.days_in_stage}d</TableCell>
                  <TableCell className="text-right">
                    {canMove && (
                      <Button size="xs" variant="outline" onClick={() => setMove({ lead, stage: null })}>
                        Move stage
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>
      )}

      <RecentStageChanges />
      <MoveStageDialog lead={move.lead} initialStage={move.stage} open={!!move.lead} onOpenChange={(o) => !o && setMove({ lead: null, stage: null })} />
    </>
  )
}
