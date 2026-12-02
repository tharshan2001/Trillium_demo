import { useState } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { AlertCircle, ArrowRight, LayoutGrid, List, MoreHorizontal, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { SourceLabel, StageBadge } from '@/components/common/badges'
import { NativeSelect } from '@/components/common/form'
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pager, SectionCard, UserAvatar } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDateTime } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'
import { usePipeline, useStageChanges } from '../api'
import { MoveStageDialog } from './MoveStageDialog'
import { StageGuide } from './StageGuide'

function FollowUpHint({ lead }) {
  if (lead.overdue_task_count > 0)
    return (
      <span className="mt-1.5 flex items-center gap-1 text-xs font-medium text-brand-600">
        <AlertCircle className="size-3" aria-hidden /> Follow-up overdue
      </span>
    )
  if (lead.due_today_count > 0) return <span className="mt-1.5 block text-xs text-amber-800">Follow-up due today</span>
  return null
}

function LeadCard({ lead, onMove, canMove, showOwner, dragging = false }) {
  const navigate = useNavigate()
  return (
    <div className={cn('rounded-lg border bg-white p-3 transition-shadow', dragging ? 'shadow-lg ring-1 ring-ink-300' : 'hover:border-ink-300')}>
      <div className="flex items-start justify-between gap-2">
        <button type="button" className="min-w-0 text-left" onClick={() => navigate(`/leads/${lead.lead_id}`)}>
          <span className="block truncate text-sm font-medium hover:underline">{lead.full_name}</span>
          <span className="block truncate text-xs text-muted-foreground">{lead.program?.name}</span>
        </button>
        {canMove && !dragging && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-xs" className="-mr-1 shrink-0" aria-label={`Actions for ${lead.full_name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onMove(lead)}>Move stage…</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate(`/leads/${lead.lead_id}`)}>Open lead</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <SourceLabel source={lead.source} className="min-w-0 truncate" />
        <span className="tabular ml-auto text-xs text-muted-foreground">{lead.days_in_stage}d</span>
        {showOwner && <UserAvatar user={lead.assignee} size="sm" className={cn(lead.is_unassigned && 'bg-ink-300')} />}
      </div>
      <FollowUpHint lead={lead} />
    </div>
  )
}

function DraggableCard(props) {
  const { lead, canMove } = props
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.lead_id, data: { lead }, disabled: !canMove })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} aria-roledescription="Draggable lead" className={cn('touch-none', isDragging && 'opacity-40')}>
      <LeadCard {...props} />
    </div>
  )
}

function Column({ column, onMove, canMove, showOwner, dropState }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.stage.stage_code })
  const blocked = dropState === 'blocked' || dropState === 'not_permitted'
  return (
    <section
      ref={setNodeRef}
      aria-label={`${column.stage.stage_name}, ${column.count} leads`}
      className={cn(
        'flex w-64 shrink-0 flex-col rounded-xl bg-ink-50/80 transition-colors',
        isOver && !blocked && 'bg-brand-50 ring-2 ring-brand-500',
        blocked && 'opacity-45',
      )}
    >
      <header className="flex items-center justify-between px-3 py-2.5">
        <h2 className="text-sm font-medium">{column.stage.stage_name}</h2>
        <span className="tabular text-xs text-muted-foreground">{column.count}</span>
      </header>
      {dropState && dropState !== 'current' && (
        <p className="mx-2 mb-2 rounded-md bg-white px-2 py-1 text-xs text-muted-foreground">
          {blocked ? 'Requirement not met' : dropState === 'needs_input' ? 'Drop to add details' : 'Drop to move here'}
        </p>
      )}
      <div className="scrollbar-thin grid max-h-[560px] content-start gap-2 overflow-y-auto px-2 pb-2">
        {column.leads.map((lead) => (
          <DraggableCard key={lead.lead_id} lead={lead} onMove={onMove} canMove={canMove} showOwner={showOwner} />
        ))}
        {column.count > column.leads.length && (
          <Link to={`/leads?stage_id=${column.stage.stage_id}`} className="py-1 text-center text-xs font-medium hover:underline">
            View all {column.count}
          </Link>
        )}
        {column.count === 0 && <p className="py-6 text-center text-xs text-muted-foreground">No leads</p>}
      </div>
    </section>
  )
}

function RecentStageChanges() {
  const { data: lookups } = useLookups()
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState(false)
  const { data, isLoading } = useStageChanges({ per_page: expanded ? 10 : 5, page })
  return (
    <SectionCard
      title="Recent stage changes"
      actions={
        <Button variant="ghost" size="sm" onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Show less' : 'Show more'}
        </Button>
      }
      bodyClassName="px-2 pb-2 pt-0"
    >
      {isLoading ? (
        <LoadingBlock rows={3} />
      ) : !data?.data.length ? (
        <EmptyState title="No stage changes yet" />
      ) : (
        <>
          <Table>
            <TableHeader className="[&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground">
              <TableRow>
                <TableHead className="pl-3">Lead</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead>Change</TableHead>
                <TableHead>By</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((h) => (
                <TableRow key={h.history_id} className="text-sm">
                  <TableCell className="pl-3 font-medium">
                    <Link to={`/leads/${h.lead.lead_id}`} className="hover:underline">
                      {h.lead.full_name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{lookups?.programs.find((p) => p.program_id === h.lead.program_id)?.name}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1.5">
                      <StageBadge stage={h.from_stage} />
                      <ArrowRight className="size-3 text-muted-foreground" aria-label="to" />
                      <StageBadge stage={h.to_stage} />
                    </span>
                  </TableCell>
                  <TableCell>{h.changed_by_user?.name ?? 'System'}</TableCell>
                  <TableCell className="tabular whitespace-nowrap text-muted-foreground">{formatDateTime(h.changed_at)}</TableCell>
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

function Item({ value, label, tone }) {
  return (
    <span>
      <span className={cn('tabular font-semibold', tone)}>{value}</span> <span className="text-muted-foreground">{label}</span>
    </span>
  )
}

function Summary({ k, flag, onToggleFollowUp }) {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      <Item value={k.total} label="leads" />
      <button
        type="button"
        aria-pressed={flag === 'follow_up_required'}
        onClick={onToggleFollowUp}
        className={cn('rounded-sm hover:underline', flag === 'follow_up_required' && 'underline decoration-brand-500 decoration-2 underline-offset-4')}
      >
        <Item value={k.follow_up_required} label="need follow-up" tone="text-brand-600" />
      </button>
      <Item value={k.application_started} label="applications started" />
      <Item value={k.enrolled} label="enrolled" />
      <Item value={k.lost_inactive} label="lost or inactive" />
    </p>
  )
}

export function PipelinePage() {
  const { can } = useAuth()
  const { data: lookups } = useLookups()
  const [view, setView] = useState('kanban')
  const [search, setSearch] = useState('')
  const debounced = useDebounced(search)
  const [filters, setFilters] = useState({ program_id: '', lead_source_id: '', assigned_to: '', flag: '' })
  const [move, setMove] = useState({ lead: null, stage: null })
  const [activeLead, setActiveLead] = useState(null)
  const [dropStates, setDropStates] = useState({})
  const { data, isLoading, error, refetch } = usePipeline({ ...filters, search: debounced })
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor))
  const canMove = can('leads.change_stage')
  const showOwner = can('leads.view_all')
  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))
  const columns = data?.columns ?? []
  const listRows = columns.flatMap((c) => c.leads)

  const onDragStart = async (e) => {
    const lead = e.active.data.current.lead
    setActiveLead(lead)
    try {
      const res = await api.get(`/leads/${lead.lead_id}/stage-options`)
      setDropStates(Object.fromEntries(res.data.map((o) => [o.stage.stage_code, o])))
    } catch {
      setDropStates({})
    }
  }
  const endDrag = () => {
    setActiveLead(null)
    setDropStates({})
  }

  return (
    <>
      <PageHeader
        title="Pipeline"
        description="Move leads through the 13 admissions stages. Each stage checks its requirement before a move is saved."
        actions={
          <>
            <StageGuide />
            <div role="radiogroup" aria-label="Layout" className="flex rounded-lg border bg-white p-0.5">
              {[
                ['kanban', 'Board', LayoutGrid],
                ['list', 'List', List],
              ].map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={view === key}
                  onClick={() => setView(key)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium',
                    view === key ? 'bg-brand-500 text-white' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden /> {label}
                </button>
              ))}
            </div>
          </>
        }
        meta={
          data && (
            <Summary
              k={data.kpis}
              flag={filters.flag}
              onToggleFollowUp={() => setFilters((f) => ({ ...f, flag: f.flag === 'follow_up_required' ? '' : 'follow_up_required' }))}
            />
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-64 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input data-page-search value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search leads" className="bg-white pl-8" aria-label="Search leads" />
        </div>
        <NativeSelect aria-label="Programme" className="w-48 bg-white" value={filters.program_id} onChange={setFilter('program_id')}>
          <option value="">All programmes</option>
          {lookups?.programs.map((p) => (
            <option key={p.program_id} value={p.program_id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Lead source" className="w-40 bg-white" value={filters.lead_source_id} onChange={setFilter('lead_source_id')}>
          <option value="">All sources</option>
          {lookups?.lead_sources.map((s) => (
            <option key={s.source_id} value={s.source_id}>
              {s.source_name}
            </option>
          ))}
        </NativeSelect>
        {showOwner && (
          <NativeSelect aria-label="Owner" className="w-40 bg-white" value={filters.assigned_to} onChange={setFilter('assigned_to')}>
            <option value="">All owners</option>
            {lookups?.staff.map((s) => (
              <option key={s.user_id} value={s.user_id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>

      {isLoading ? (
        <LoadingBlock rows={6} />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : view === 'kanban' ? (
        <DndContext
          sensors={sensors}
          onDragStart={onDragStart}
          onDragCancel={endDrag}
          onDragEnd={(e) => {
            const lead = e.active.data.current?.lead
            const target = e.over?.id
            const option = dropStates[target]
            endDrag()
            if (!lead || !target || target === lead.stage.stage_code) return
            if (option?.state === 'blocked' || option?.state === 'not_permitted') {
              toast.error(`Can't move ${lead.full_name} to ${option.stage.stage_name}`, { description: option.missing[0] })
              return
            }
            setMove({ lead, stage: target })
          }}
        >
          <div className="scrollbar-thin mb-6 flex gap-3 overflow-x-auto pb-3">
            {columns.map((column) => (
              <Column
                key={column.stage.stage_id}
                column={column}
                canMove={canMove}
                showOwner={showOwner}
                dropState={activeLead ? dropStates[column.stage.stage_code]?.state : undefined}
                onMove={(lead) => setMove({ lead, stage: null })}
              />
            ))}
          </div>
          <DragOverlay>{activeLead && <LeadCard lead={activeLead} canMove={false} showOwner={showOwner} dragging />}</DragOverlay>
        </DndContext>
      ) : (
        <SectionCard className="mb-6" bodyClassName="p-2">
          <Table>
            <TableHeader className="[&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground">
              <TableRow>
                <TableHead className="pl-3">Lead</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>In stage</TableHead>
                <TableHead className="pr-3">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listRows.map((lead) => (
                <TableRow key={lead.lead_id} className="text-sm">
                  <TableCell className="pl-3">
                    <Link to={`/leads/${lead.lead_id}`} className="font-medium hover:underline">
                      {lead.full_name}
                    </Link>
                    <FollowUpHint lead={lead} />
                  </TableCell>
                  <TableCell>{lead.program?.name}</TableCell>
                  <TableCell>
                    <SourceLabel source={lead.source} className="text-sm" />
                  </TableCell>
                  <TableCell>
                    <StageBadge stage={lead.stage} />
                  </TableCell>
                  <TableCell>{lead.is_unassigned ? 'Unassigned' : lead.assignee?.short_name}</TableCell>
                  <TableCell className="tabular text-muted-foreground">{lead.days_in_stage}d</TableCell>
                  <TableCell className="pr-3 text-right">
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
