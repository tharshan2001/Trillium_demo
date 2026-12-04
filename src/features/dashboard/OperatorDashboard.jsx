import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Download,
  Filter,
  GraduationCap,
  Landmark,
  MessageSquare,
  Newspaper,
  Plus,
  RefreshCw,
  ShieldCheck,
  StickyNote,
  TriangleAlert,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Pill, PriorityBadge, StatusPill } from '@/components/common/badges'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { EmptyState, ErrorBlock, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDate, formatDateTime, formatRelative, greeting, fromDateTimeInput } from '@/lib/format'
import { useApiMutation, useClock } from '@/lib/query'
import { cn } from '@/lib/utils'
import { AreaTrendChart, FunnelChart, Sparkline, VerticalBarChart, formatValue } from './parts'

const SAVED_VIEW_KEY = 'tvi.operator.view'
const EMPTY_FILTERS = { days: '30', program_id: '', intake_id: '', campus: '', cohort: '', student_status: '', lead_source_id: '', manager_id: '' }
const RANGES = [
  ['30', 'Last 30 days'],
  ['90', 'Last 90 days'],
  ['180', 'Last 6 months'],
  ['365', 'Last 12 months'],
]
const STATUS_META = {
  on_track: { label: 'On track', tone: 'green', icon: CheckCircle2 },
  at_risk: { label: 'At risk', tone: 'yellow', icon: TriangleAlert },
  off_track: { label: 'Off track', tone: 'red', icon: TriangleAlert },
  neutral: { label: 'No target', tone: 'neutral', icon: null },
}
const QUICK_ICONS = { students: GraduationCap, finance: Landmark, placements: Users, reports: ShieldCheck }

function loadSavedView() {
  try {
    return { ...EMPTY_FILTERS, ...JSON.parse(localStorage.getItem(SAVED_VIEW_KEY) ?? '{}') }
  } catch {
    return EMPTY_FILTERS
  }
}

function toQuery(filters) {
  return Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''))
}

/** Says which records a group of figures is built from, and which filters cannot apply to it. */
function scopeNote(group, filters, studentCount) {
  if (group === 'recruitment') return filters.student_status ? 'From lead records · student status does not apply to prospects' : 'From lead records'
  return `From ${studentCount} sample student record${studentCount === 1 ? '' : 's'}${group === 'finance' ? '' : ' · current position, not affected by date range'}`
}

function exportKpis(data) {
  const rows = [['Group', 'Indicator', 'Current', 'Target', 'Difference', 'Previous period', 'Status']]
  for (const g of data.kpi_groups) {
    for (const k of g.kpis) rows.push([g.label, k.label, k.value, k.target ?? '', k.difference ?? '', k.previous ?? '', STATUS_META[k.status].label])
  }
  rows.push([])
  rows.push(['Receivables age', 'Amount'])
  for (const r of data.receivables) rows.push([r.bucket, r.amount])
  rows.push([])
  rows.push(['Funnel step', 'Leads'])
  for (const f of data.funnel) rows.push([f.label, f.count])
  const csv = rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `executive-dashboard-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function FilterBar({ options, draft, setDraft, onApply, onClear, onRefresh, onExport, onSave, refreshing }) {
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }))
  const select = (key, label, items, valueKey, labelKey) => (
    <NativeSelect aria-label={label} value={draft[key]} onChange={set(key)} className="h-8 text-xs">
      <option value="">{label}</option>
      {items.map((item) =>
        typeof item === 'string' ? (
          <option key={item} value={item}>
            {item}
          </option>
        ) : (
          <option key={item[valueKey]} value={item[valueKey]}>
            {item[labelKey]}
          </option>
        ),
      )}
    </NativeSelect>
  )
  return (
    <SectionCard bodyClassName="p-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8">
        <NativeSelect aria-label="Date range" value={draft.days} onChange={set('days')} className="h-8 text-xs">
          {RANGES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </NativeSelect>
        {select('program_id', 'All programs', options.programs, 'program_id', 'name')}
        {select('intake_id', 'All intakes', options.intakes, 'intake_id', 'name')}
        {select('cohort', 'All cohorts', options.cohorts)}
        {select('campus', 'All campuses', options.campuses)}
        {select('student_status', 'All student statuses', options.student_statuses)}
        {select('lead_source_id', 'All recruitment sources', options.lead_sources, 'source_id', 'source_name')}
        {select('manager_id', 'All managers', options.managers, 'user_id', 'name')}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={onApply}>
          <Filter /> Apply Filters
        </Button>
        <Button size="sm" variant="outline" onClick={onClear}>
          <X /> Clear Filters
        </Button>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={onRefresh} disabled={refreshing}>
            <RefreshCw className={cn(refreshing && 'animate-spin')} /> Refresh
          </Button>
          <Button size="sm" variant="outline" onClick={onExport}>
            <Download /> Export
          </Button>
          <Button size="sm" variant="outline" onClick={onSave}>
            <Bookmark /> Save View
          </Button>
        </div>
      </div>
    </SectionCard>
  )
}

function KpiTile({ kpi, updatedAt }) {
  const meta = STATUS_META[kpi.status]
  const delta = kpi.previous === null ? null : kpi.value - kpi.previous
  const deltaGood = delta === null ? null : (kpi.key === 'receivables_60' ? delta <= 0 : delta >= 0)
  const fmt = kpi.format === 'currency' ? 'compact-currency' : kpi.format
  return (
    <div className="flex flex-col rounded-lg border p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{kpi.label}</p>
        <Pill tone={meta.tone} className="normal-case">
          {meta.icon && <meta.icon className="size-3" />} {meta.label}
        </Pill>
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <p className="text-2xl font-bold tabular-nums">{formatValue(kpi.value, fmt)}</p>
        <Sparkline values={kpi.trend} />
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-1 text-[11px]">
        <div>
          <dt className="text-muted-foreground">Target</dt>
          <dd className="font-medium tabular-nums">{formatValue(kpi.target, fmt)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">vs target</dt>
          <dd className="font-medium tabular-nums">
            {kpi.difference === null ? '—' : `${kpi.difference > 0 ? '+' : ''}${formatValue(kpi.difference, fmt)}`}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Prev. period</dt>
          <dd className="flex items-center gap-0.5 font-medium tabular-nums">
            {formatValue(kpi.previous, fmt)}
            {delta !== null && delta !== 0 && (
              <span className={cn('inline-flex', deltaGood ? 'text-emerald-600' : 'text-red-600')} aria-label={delta > 0 ? 'Up' : 'Down'}>
                {delta > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              </span>
            )}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-[10px] text-muted-foreground">Updated {formatDateTime(updatedAt)}</p>
    </div>
  )
}

function ActivityDialog({ state, managers, onClose }) {
  const { mode, activity } = state ?? {}
  const [text, setText] = useState('')
  const [recipient, setRecipient] = useState('')
  const [form, setForm] = useState({ description: '', responsible_id: '', priority: 'Normal', due_at: '' })
  const [errors, setErrors] = useState({})
  const done = () => {
    setText('')
    setRecipient('')
    setForm({ description: '', responsible_id: '', priority: 'Normal', due_at: '' })
    setErrors({})
    onClose()
  }
  const opts = { onSuccess: done, onError: (e) => e.status === 422 && setErrors(e.errors ?? {}) }
  const act = useApiMutation(({ id, action, body }) => api.post(`/dashboard/operator/activities/${id}/${action}`, body), {
    ...opts,
    success: (_, v) => ({ notes: 'Note added', escalate: 'Activity escalated', contact: 'Message sent' })[v.action],
  })
  const create = useApiMutation((body) => api.post('/dashboard/operator/activities', body), { ...opts, success: 'Activity assigned' })

  const titles = {
    notes: ['Add note', activity?.description],
    escalate: ['Escalate activity', 'The escalation is sent to senior management and the priority becomes Critical.'],
    contact: ['Contact', 'Send a message about this activity. It is also recorded in the activity notes.'],
    assign: ['Assign a task', 'Create an activity for yourself or another manager.'],
  }
  const [title, description] = titles[mode] ?? ['', '']

  const submit = (e) => {
    e.preventDefault()
    if (mode === 'assign') {
      create.mutate({ ...form, due_at: form.due_at ? fromDateTimeInput(form.due_at) : '' })
    } else if (mode === 'contact') {
      act.mutate({ id: activity.activity_id, action: 'contact', body: { recipient_id: recipient, message: text } })
    } else {
      act.mutate({ id: activity.activity_id, action: mode, body: mode === 'notes' ? { note: text } : { reason: text } })
    }
  }
  const pending = act.isPending || create.isPending

  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && done()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          {mode === 'assign' ? (
            <>
              <Field label="Activity" htmlFor="act_desc" required error={errors.description}>
                <CharCounterTextarea id="act_desc" maxLength={255} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
              <Field label="Responsible manager" htmlFor="act_owner" required error={errors.responsible_id}>
                <NativeSelect id="act_owner" value={form.responsible_id} onChange={(e) => setForm({ ...form, responsible_id: e.target.value })} invalid={!!errors.responsible_id}>
                  <option value="">Select manager…</option>
                  {managers.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.name} ({m.area})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Priority" htmlFor="act_priority">
                  <NativeSelect id="act_priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    {['Low', 'Normal', 'High', 'Critical'].map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Due" htmlFor="act_due" required error={errors.due_at}>
                  <Input id="act_due" type="datetime-local" value={form.due_at} onChange={(e) => setForm({ ...form, due_at: e.target.value })} />
                </Field>
              </div>
            </>
          ) : (
            <>
              {mode === 'contact' && (
                <Field label="Contact" htmlFor="act_recipient" required error={errors.recipient_id}>
                  <NativeSelect id="act_recipient" value={recipient} onChange={(e) => setRecipient(e.target.value)} invalid={!!errors.recipient_id}>
                    <option value="">Select person…</option>
                    {managers.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.name} ({m.area})
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              )}
              <Field
                label={{ notes: 'Note', escalate: 'Reason', contact: 'Message' }[mode]}
                htmlFor="act_text"
                required={mode !== 'escalate'}
                error={errors.note ?? errors.message}
              >
                <CharCounterTextarea id="act_text" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
              </Field>
            </>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={done}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending} variant={mode === 'escalate' ? 'destructive' : 'default'}>
              {{ notes: 'Add note', escalate: 'Escalate', contact: 'Send', assign: 'Assign' }[mode]}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ActionCentre({ activities, managers, now }) {
  const [dialog, setDialog] = useState(null)
  const [expanded, setExpanded] = useState(null)
  const complete = useApiMutation((id) => api.post(`/dashboard/operator/activities/${id}/complete`), { success: 'Activity completed' })
  const open = activities.filter((a) => a.status !== 'Completed').length

  return (
    <SectionCard
      title="TODAY'S ACTION CENTRE"
      icon={ClipboardCheck}
      description={`${open} open · other managers' activities are view-only`}
      actions={
        <Button size="sm" onClick={() => setDialog({ mode: 'assign' })}>
          <Plus /> Assign Task
        </Button>
      }
      bodyClassName="p-0"
    >
      {activities.length ? (
        <ul className="divide-y">
          {activities.map((a) => {
            const done = a.status === 'Completed'
            return (
              <li key={a.activity_id} className={cn('px-4 py-3', done && 'opacity-60')}>
                <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                  <div className="min-w-0 flex-1 basis-64">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PriorityBadge priority={a.priority} />
                      <StatusPill status={done ? 'Completed' : a.is_overdue ? 'Overdue' : a.status} />
                      {a.escalated && <StatusPill status="Escalated" />}
                      {!a.can_edit && <Pill tone="gray">View only</Pill>}
                    </div>
                    <p className={cn('mt-1 text-[13px] font-medium', done && 'line-through')}>{a.description}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {a.responsible?.name} · {a.area} · Due {formatDate(a.due_at)} ({formatRelative(a.due_at, now)})
                      {a.related_link && (
                        <>
                          {' · '}
                          <Link to={a.related_link} className="font-semibold text-brand-600 hover:underline">
                            Open record
                          </Link>
                        </>
                      )}
                      {a.notes.length > 0 && (
                        <>
                          {' · '}
                          <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setExpanded(expanded === a.activity_id ? null : a.activity_id)}>
                            {a.notes.length} note{a.notes.length > 1 ? 's' : ''}
                          </button>
                        </>
                      )}
                    </p>
                  </div>
                  {a.can_edit && !done && (
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="xs" variant="outline" onClick={() => setDialog({ mode: 'notes', activity: a })}>
                        <StickyNote /> Note
                      </Button>
                      <Button size="xs" variant="outline" onClick={() => setDialog({ mode: 'contact', activity: a })}>
                        <MessageSquare /> Contact
                      </Button>
                      <Button size="xs" variant="outline" onClick={() => setDialog({ mode: 'escalate', activity: a })} disabled={a.escalated}>
                        <TriangleAlert /> Escalate
                      </Button>
                      <Button size="xs" onClick={() => complete.mutate(a.activity_id)} disabled={complete.isPending}>
                        Complete
                      </Button>
                    </div>
                  )}
                </div>
                {expanded === a.activity_id && (
                  <ul className="mt-2 grid gap-1 rounded-lg bg-muted/50 p-2 text-xs">
                    {a.notes.map((n, i) => (
                      <li key={i}>
                        <span className="font-medium">{n.author?.name}</span> <span className="text-muted-foreground">({formatRelative(n.at, now)})</span>: {n.note}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState title="No activities for this manager" />
      )}
      <ActivityDialog key={dialog ? `${dialog.mode}-${dialog.activity?.activity_id ?? 'new'}` : 'closed'} state={dialog} managers={managers} onClose={() => setDialog(null)} />
    </SectionCard>
  )
}

/** SRS §3.2.2 – Management Operator executive dashboard. */
export function OperatorDashboard() {
  const { user } = useAuth()
  const { now } = useClock()
  const [draft, setDraft] = useState(loadSavedView)
  const [applied, setApplied] = useState(draft)
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['dashboard', 'operator', applied],
    queryFn: () => api.get('/dashboard/operator', toQuery(applied)),
    placeholderData: (prev) => prev,
  })

  const clear = () => {
    setDraft(EMPTY_FILTERS)
    setApplied(EMPTY_FILTERS)
  }
  const save = () => {
    localStorage.setItem(SAVED_VIEW_KEY, JSON.stringify(draft))
    setApplied(draft)
    toast.success('View saved. It opens with these filters next time.')
  }

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-bold">
          {greeting(now)}, {user.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          Executive Dashboard · Trillium Group institutional overview · {formatDate(now, 'EEEE, MMMM d, yyyy')}
        </p>
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-4">
          <FilterBar
            options={data.filters}
            draft={draft}
            setDraft={setDraft}
            onApply={() => setApplied(draft)}
            onClear={clear}
            onRefresh={() => refetch()}
            onExport={() => exportKpis(data)}
            onSave={save}
            refreshing={isFetching}
          />

          <ActionCentre activities={data.activities} managers={data.filters.managers} now={now} />

          {data.kpi_groups.map((group) => (
            <SectionCard key={group.key} title={`${group.label.toUpperCase()} PERFORMANCE`} icon={BarChart3} description={scopeNote(group.key, applied, data.student_count)}>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {group.kpis.map((k) => (
                  <KpiTile key={k.key} kpi={k} updatedAt={data.updated_at} />
                ))}
              </div>
            </SectionCard>
          ))}

          <div className="grid gap-4 xl:grid-cols-2">
            <SectionCard title="RECRUITMENT FUNNEL" description="Leads captured in the selected period, by furthest stage reached">
              {data.funnel[0].count ? <FunnelChart steps={data.funnel} /> : <EmptyState title="No leads match these filters" />}
            </SectionCard>
            <SectionCard title="RECEIVABLES AGING" description="Outstanding amounts by age">
              {data.receivables.some((r) => r.amount) ? (
                <VerticalBarChart data={data.receivables} labelKey="bucket" valueKey="amount" label="Receivables aging" />
              ) : (
                <EmptyState title="No receivables match these filters" />
              )}
            </SectionCard>
            <SectionCard title="CASH COLLECTED – TREND" description="Collected per month against the monthly target" className="xl:col-span-2">
              {data.student_count ? (
                <AreaTrendChart
                  data={data.cash_collections}
                  valueKey="collected"
                  targetKey="target"
                  label="Cash collected by month"
                  labelFor={(d, long) => formatDate(`${d.month}-15`, long ? 'MMMM yyyy' : 'MMM')}
                />
              ) : (
                <EmptyState title="No collections match these filters" />
              )}
            </SectionCard>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <SectionCard title="QUICK NAVIGATION">
              <div className="grid gap-2 sm:grid-cols-2">
                {data.quick_links.map((q) => {
                  const Icon = QUICK_ICONS[q.key]
                  return (
                    <Link key={q.key} to={q.to} className="group flex items-center gap-3 rounded-lg border p-3 transition hover:border-brand-200 hover:bg-brand-50/40">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{q.label}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {q.alerts} {q.alert_label}
                        </span>
                      </span>
                      {q.alerts > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1.5 text-[10px] font-bold text-white">{q.alerts}</span>}
                      <ChevronRight className="size-4 text-muted-foreground group-hover:text-brand-600" />
                    </Link>
                  )
                })}
              </div>
            </SectionCard>
            <SectionCard title="NEWS & INTELLIGENCE" icon={Newspaper} description="Sample feed – requirements are defined in the separate AI Management SRS">
              <ul className="divide-y">
                {data.news.map((n) => (
                  <li key={n.id} className="flex items-start gap-3 py-2.5">
                    <Pill tone="neutral" className="mt-0.5">
                      {n.tag}
                    </Pill>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium">{n.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {n.source} · {formatRelative(n.published_at, now)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>
        </div>
      )}
    </>
  )
}

