import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleAlert,
  CircleArrowUp,
  CircleDot,
  Download,
  ExternalLink,
  Filter,
  GraduationCap,
  Info,
  Landmark,
  ListPlus,
  Mail,
  MessageSquare,
  Newspaper,
  Phone,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  StickyNote,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Pill, StatusPill } from '@/components/common/badges'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { EmptyState, ErrorBlock, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDate, formatRelative, formatTime, fromDateTimeInput } from '@/lib/format'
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
  on_track: { label: 'On Target', tone: 'green', text: 'text-emerald-700' },
  at_risk: { label: 'Attention Required', tone: 'yellow', text: 'text-brand-700' },
  off_track: { label: 'Critical', tone: 'red', text: 'text-brand-700' },
  neutral: { label: 'No target', tone: 'neutral', text: '' },
}
const LOWER_IS_BETTER = ['at_risk', 'outstanding', 'below_minimum']
const AGING_COLORS = ['#6b7078', '#b57b0c', '#d4621d', '#c8102e', '#8e0b21']
const QUICK_ICONS = { students: GraduationCap, finance: Landmark, placements: Users, reports: ShieldCheck }

function PanelLink({ to, children }) {
  return (
    <Link to={to} className="text-xs font-semibold text-brand-600 hover:underline">
      {children} →
    </Link>
  )
}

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

function FilterBar({ options, draft, setDraft, onApply, onClear, onRefresh, onExport, onSave, refreshing, refreshedAt }) {
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }))
  const field = (label, value, onChange, children) => (
    <label className="grid gap-1">
      <span className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</span>
      <NativeSelect aria-label={label} value={value} onChange={onChange} className="h-9 text-xs">
        {children}
      </NativeSelect>
    </label>
  )
  const options_ = (items, valueKey, labelKey) =>
    items.map((item) =>
      typeof item === 'string' ? (
        <option key={item} value={item}>
          {item}
        </option>
      ) : (
        <option key={item[valueKey]} value={item[valueKey]}>
          {item[labelKey]}
        </option>
      ),
    )
  const group = draft.intake_id ? `intake:${draft.intake_id}` : draft.cohort ? `cohort:${draft.cohort}` : ''
  const setGroup = (e) => {
    const [kind, ...rest] = e.target.value.split(':')
    const id = rest.join(':')
    setDraft((d) => ({ ...d, intake_id: kind === 'intake' ? id : '', cohort: kind === 'cohort' ? id : '' }))
  }
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs 2xl:sticky 2xl:top-0 2xl:z-20">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {field(
          'Date range',
          draft.days,
          set('days'),
          RANGES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          )),
        )}
        {field('Program', draft.program_id, set('program_id'), [
          <option key="all" value="">
            All programs
          </option>,
          ...options_(options.programs, 'program_id', 'name'),
        ])}
        {field('Cohort or intake', group, setGroup, [
          <option key="all" value="">
            All cohorts
          </option>,
          <optgroup key="cohorts" label="Cohorts">
            {options.cohorts.map((c) => (
              <option key={c} value={`cohort:${c}`}>
                {c}
              </option>
            ))}
          </optgroup>,
          <optgroup key="intakes" label="Intakes">
            {options.intakes.map((i) => (
              <option key={i.intake_id} value={`intake:${i.intake_id}`}>
                {i.name}
              </option>
            ))}
          </optgroup>,
        ])}
        {field('Campus', draft.campus, set('campus'), [
          <option key="all" value="">
            All campuses
          </option>,
          ...options_(options.campuses),
        ])}
        {field('Student status', draft.student_status, set('student_status'), [
          <option key="all" value="">
            All statuses
          </option>,
          ...options_(options.student_statuses),
        ])}
        {field('Recruitment source', draft.lead_source_id, set('lead_source_id'), [
          <option key="all" value="">
            All sources
          </option>,
          ...options_(options.lead_sources, 'source_id', 'source_name'),
        ])}
        {field('Assigned manager', draft.manager_id, set('manager_id'), [
          <option key="all" value="">
            All managers
          </option>,
          ...options_(options.managers, 'user_id', 'name'),
        ])}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={onApply}>
          <Filter /> Apply filters
        </Button>
        <Button size="sm" variant="outline" onClick={onClear}>
          <X /> Clear filters
        </Button>
        <Button size="sm" variant="outline" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw className={cn(refreshing && 'animate-spin')} /> Refresh
        </Button>
        <Button size="sm" variant="outline" onClick={onExport}>
          <Download /> Export
        </Button>
        <Button size="sm" variant="outline" onClick={onSave}>
          <Bookmark /> Save view
        </Button>
        <span className="ml-auto text-xs text-muted-foreground">Last refreshed {formatDate(refreshedAt, 'HH:mm')}</span>
      </div>
    </div>
  )
}

function KpiTile({ kpi, updatedAt, to }) {
  const meta = STATUS_META[kpi.status]
  const delta = kpi.previous === null || kpi.value === null ? null : kpi.value - kpi.previous
  const good = delta === null ? true : LOWER_IS_BETTER.includes(kpi.key) ? delta <= 0 : delta >= 0
  const change = delta !== null && kpi.previous ? Math.round(Math.abs(delta / kpi.previous) * 100) : null
  const tone = good ? 'text-emerald-700' : 'text-brand-700'
  const trend = kpi.trend?.length ? kpi.trend : delta === null ? [] : [kpi.previous, (kpi.previous + kpi.value) / 2, kpi.value]
  return (
    <div className="flex flex-col rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">{kpi.label}</p>
        <span title={meta.label} className="text-muted-foreground">
          <Info className="size-4" aria-hidden />
        </span>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <p className="text-3xl font-bold tabular-nums">{formatValue(kpi.value, kpi.format)}</p>
        {change !== null && (
          <span className={cn('flex items-center gap-0.5 text-xs font-semibold', tone)}>
            {delta >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
            {change}%<span className="sr-only">{delta >= 0 ? ' up' : ' down'} on the previous period</span>
          </span>
        )}
      </div>
      <div className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{kpi.target === null ? 'No target set' : `Target ${formatValue(kpi.target, kpi.format)}`}</span>
        {kpi.difference !== null && (
          <span className={cn('font-semibold', meta.text)}>
            {kpi.difference > 0 ? '+' : ''}
            {formatValue(kpi.difference, kpi.format)}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Last period {formatValue(kpi.previous, kpi.format)}</p>
      <div className="mt-1 flex min-h-7 items-end justify-between gap-2">
        <Sparkline values={trend} good={good} />
        <span className="text-[11px] text-muted-foreground">Updated {formatTime(updatedAt)}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
        <Pill tone={meta.tone} className="h-6 normal-case">
          <span className="size-1.5 rounded-full bg-current" /> {meta.label}
        </Pill>
        {to && (
          <Link to={to} className="text-xs font-semibold text-brand-600 hover:underline">
            View records →
          </Link>
        )}
      </div>
    </div>
  )
}

function ActivityDialog({ state, managers, onClose }) {
  const { mode, activity, channel, initial } = state ?? {}
  const [text, setText] = useState('')
  const [recipient, setRecipient] = useState('')
  const [form, setForm] = useState({ description: initial ?? '', responsible_id: '', priority: 'Normal', due_at: '' })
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
    success: (_, v) => ({ notes: 'Note added', escalate: 'Activity escalated', contact: 'Message recorded', assign: 'Activity reassigned' })[v.action],
  })
  const create = useApiMutation((body) => api.post('/dashboard/operator/activities', body), { ...opts, success: 'Activity assigned' })

  const titles = {
    notes: ['Add note', activity?.description],
    escalate: ['Escalate activity', 'The escalation is sent to senior management and the priority becomes Critical.'],
    contact: [channel ?? 'Contact', 'Record a message about this activity. It is added to the activity notes; nothing is sent outside the portal.'],
    reassign: ['Assign activity', activity?.title],
    assign: ['Assign a task', 'Create an activity for yourself or another manager.'],
  }
  const [title, description] = titles[mode] ?? ['', '']

  const submit = (e) => {
    e.preventDefault()
    if (mode === 'assign') {
      create.mutate({ ...form, due_at: form.due_at ? fromDateTimeInput(form.due_at) : '' })
    } else if (mode === 'contact') {
      act.mutate({ id: activity.activity_id, action: 'contact', body: { recipient_id: recipient, message: channel ? `${channel}: ${text}` : text } })
    } else if (mode === 'reassign') {
      act.mutate({ id: activity.activity_id, action: 'assign', body: { responsible_id: recipient } })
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
          ) : mode === 'reassign' ? (
            <Field label="Assign to" htmlFor="act_next" required error={errors.responsible_id}>
              <NativeSelect id="act_next" value={recipient} onChange={(e) => setRecipient(e.target.value)} invalid={!!errors.responsible_id}>
                <option value="">Select manager…</option>
                {managers
                  .filter((m) => m.user_id !== activity?.responsible_id)
                  .map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.name} ({m.area})
                    </option>
                  ))}
              </NativeSelect>
            </Field>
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
              {{ notes: 'Add note', escalate: 'Escalate', contact: 'Record', assign: 'Assign', reassign: 'Assign' }[mode]}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const PRIORITY_META = {
  Critical: { icon: CircleAlert, tone: 'red', color: 'text-brand-700' },
  High: { icon: TriangleAlert, tone: 'yellow', color: 'text-amber-600' },
  Normal: { icon: CircleDot, tone: 'gray', color: 'text-muted-foreground' },
  Low: { icon: Circle, tone: 'gray', color: 'text-muted-foreground' },
}

function ActivityRow({ activity: a, open, onToggle, onAction, onComplete, busy, now }) {
  const meta = PRIORITY_META[a.priority]
  const done = a.status === 'Completed'
  return (
    <li className={cn('border-l-4 border-l-transparent px-4 py-3', open && 'border-l-brand-700', done && 'opacity-60')}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 text-left">
        <meta.icon className={cn('mt-0.5 size-4.5 shrink-0', meta.color)} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn('text-sm font-semibold', done && 'line-through')}>{a.title}</span>
            <Pill tone={meta.tone} className="normal-case">
              {a.priority}
            </Pill>
            {a.escalated && <StatusPill status="Escalated" />}
            <span className="text-xs text-muted-foreground">{a.category}</span>
          </span>
          <span className="block text-xs text-muted-foreground">
            {a.related} · Assigned {a.responsible?.name} · <span className={cn(a.is_overdue && 'font-semibold text-brand-600')}>Due {formatDate(a.due_at)}</span> · {a.status}
          </span>
        </span>
        {open ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
      </button>
      {open && (
        <div className="mt-2 ml-7 grid gap-2">
          <p className="text-[13px]">{a.description}</p>
          {a.notes.map((n, i) => (
            <div key={i} className="rounded-lg bg-muted/60 px-3 py-2">
              <p className="text-[13px]">{n.note}</p>
              <p className="text-[11px] text-muted-foreground">
                {n.author?.name} · {formatRelative(n.at, now)}
              </p>
            </div>
          ))}
          {!a.can_edit && <p className="text-xs text-muted-foreground italic">You have view access only — actions on this item belong to {a.responsible?.name}.</p>}
          {a.can_edit && !done && (
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" onClick={() => onAction('reassign')}>
                <UserPlus /> Assign
              </Button>
              <Button size="sm" variant="outline" onClick={() => onAction('notes')}>
                <StickyNote /> Add note
              </Button>
              {[
                ['Call', Phone],
                ['Email', Mail],
                ['Send SMS', MessageSquare],
              ].map(([channel, Icon]) => (
                <Button key={channel} size="sm" variant="outline" onClick={() => onAction('contact', channel)}>
                  <Icon /> {channel}
                </Button>
              ))}
              <Button size="sm" variant="outline" onClick={() => onAction('escalate')} disabled={a.escalated}>
                <CircleArrowUp /> Escalate
              </Button>
              <Button size="sm" onClick={onComplete} disabled={busy}>
                <Check /> Mark completed
              </Button>
            </div>
          )}
          {a.related_link && (
            <Link to={a.related_link} className="justify-self-start text-xs font-semibold text-brand-600 hover:underline">
              Open record →
            </Link>
          )}
        </div>
      )}
    </li>
  )
}

function ActivityQueue({ title, description, activities, onDialog, now, emptyTitle, actions }) {
  const [priority, setPriority] = useState('All')
  const [expanded, setExpanded] = useState(undefined)
  const complete = useApiMutation((id) => api.post(`/dashboard/operator/activities/${id}/complete`), { success: 'Activity completed' })
  const openItems = activities.filter((a) => a.status !== 'Completed')
  const count = (p) => (p === 'All' ? openItems.length : openItems.filter((a) => a.priority === p).length)
  const order = Object.keys(PRIORITY_META)
  const rows = activities
    .filter((a) => priority === 'All' || a.priority === priority)
    .sort((a, b) => Number(a.status === 'Completed') - Number(b.status === 'Completed') || order.indexOf(a.priority) - order.indexOf(b.priority))
  const openId = expanded === undefined ? rows[0]?.activity_id : expanded

  return (
    <section className="rounded-xl border bg-card shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...order].map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={priority === p}
              onClick={() => {
                setPriority(p)
                setExpanded(undefined)
              }}
              className={cn('rounded-full bg-muted px-3 py-1 text-xs font-semibold', p === 'Critical' && 'bg-red-50 text-red-800', p === 'High' && 'bg-amber-50 text-amber-800', priority === p && 'bg-foreground text-white')}
            >
              {p} ({count(p)})
            </button>
          ))}
          {actions}
        </div>
      </header>
      {rows.length ? (
        <ul className="divide-y">
          {rows.map((a) => (
            <ActivityRow
              key={a.activity_id}
              activity={a}
              now={now}
              open={openId === a.activity_id}
              onToggle={() => setExpanded(openId === a.activity_id ? null : a.activity_id)}
              onAction={(mode, channel) => onDialog({ mode, activity: a, channel })}
              onComplete={() => complete.mutate(a.activity_id)}
              busy={complete.isPending}
            />
          ))}
        </ul>
      ) : (
        <EmptyState title={emptyTitle} />
      )}
    </section>
  )
}

function ActionCentre({ activities, managers, now, user }) {
  const [dialog, setDialog] = useState(null)
  const mine = activities.filter((a) => a.can_edit)
  const others = activities.filter((a) => !a.can_edit)
  const owners = [...new Set(others.map((a) => a.responsible?.name))]

  return (
    <>
      <ActivityQueue
        title={`Today's Action Centre — ${user.name}`}
        description="Your personalized list. Completed items stay in audit history."
        activities={mine}
        now={now}
        onDialog={setDialog}
        emptyTitle="You have no activities for these filters"
        actions={
          <Button size="sm" variant="outline" onClick={() => setDialog({ mode: 'assign' })}>
            <Plus /> New task
          </Button>
        }
      />
      {others.length > 0 && (
        <ActivityQueue
          title={`${owners.length === 1 ? `${owners[0]}'s queue` : "Other managers' queues"} — view only`}
          description="Cross-visibility: you can see these items but cannot act on them."
          activities={others}
          now={now}
          onDialog={setDialog}
          emptyTitle="Nothing in this queue"
        />
      )}
      <ActivityDialog key={dialog ? `${dialog.mode}-${dialog.channel ?? ''}-${dialog.activity?.activity_id ?? 'new'}` : 'closed'} state={dialog} managers={managers} onClose={() => setDialog(null)} />
    </>
  )
}

function NewsPanel({ items, now, onTask }) {
  const [saved, setSaved] = useState([])
  const [followed, setFollowed] = useState([])
  const [dismissed, setDismissed] = useState([])
  const toggle = (list, setList, id) => setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const share = async (item) => {
    try {
      await navigator.clipboard.writeText(`${item.title} (${item.source})`)
      toast.success('Headline copied')
    } catch {
      toast.error('Could not copy the headline')
    }
  }
  const visible = items.filter((n) => !dismissed.includes(n.id))
  return (
    <SectionCard title="News and Intelligence" icon={Newspaper} description="Sample feed – requirements are defined in the separate AI Management SRS">
      {visible.length ? (
        <ul className="grid gap-3">
          {visible.map((n) => (
            <li key={n.id} className="flex gap-3 rounded-lg border p-3">
              <span className="h-6 rounded bg-brand-50 px-2 text-xs leading-6 font-semibold text-brand-700" title="Relevance score">
                {n.score}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{n.title}</p>
                <p className="flex items-start gap-1 text-xs text-muted-foreground">
                  <Sparkles className="mt-0.5 size-3 shrink-0 text-brand-600" /> AI summary — {n.summary}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {n.source} · {formatRelative(n.published_at, now)} · {n.region} · {n.category}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  AI assessment: may affect {n.affects} · {n.sources} sources
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button size="xs" variant="outline" aria-pressed={saved.includes(n.id)} onClick={() => toggle(saved, setSaved, n.id)}>
                    <Bookmark /> {saved.includes(n.id) ? 'Saved' : 'Save'}
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => setDismissed([...dismissed, n.id])}>
                    <X /> Dismiss
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => share(n)}>
                    <Share2 /> Share
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => onTask(n)}>
                    <ListPlus /> Create task
                  </Button>
                  <Button size="xs" variant="outline" aria-pressed={followed.includes(n.id)} onClick={() => toggle(followed, setFollowed, n.id)}>
                    <Bell /> {followed.includes(n.id) ? 'Following' : 'Follow topic'}
                  </Button>
                  <Button size="xs" variant="ghost" onClick={() => toast.info('This is a sample item with no source link.')}>
                    <ExternalLink /> Original
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No more news items" />
      )}
    </SectionCard>
  )
}

/** SRS §3.2.2 – Management Operator executive dashboard. */
export function OperatorDashboard() {
  const { user } = useAuth()
  const { now } = useClock()
  const [draft, setDraft] = useState(loadSavedView)
  const [newsTask, setNewsTask] = useState(null)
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
        <h1 className="text-2xl font-bold">Executive Dashboard</h1>
        <p className="text-sm text-muted-foreground">Operations and Student Services — shared view across Trillium Group · {formatDate(now, 'EEEE, MMMM d, yyyy')}</p>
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
            refreshedAt={data.updated_at}
          />

          <ActionCentre activities={data.activities} managers={data.filters.managers} now={now} user={user} />

          {data.kpi_groups.map((group) => (
            <section key={group.key}>
              <h2 className="text-sm font-bold tracking-wide uppercase">{group.label}</h2>
              <p className="mb-2 text-xs text-muted-foreground">{scopeNote(group.key, applied, data.student_count)}</p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {group.kpis.map((k) => (
                  <KpiTile key={k.key} kpi={k} updatedAt={data.updated_at} to={group.key === 'recruitment' ? '/leads' : undefined} />
                ))}
              </div>
            </section>
          ))}

          <div className="grid gap-4 xl:grid-cols-2">
            <SectionCard title="Recruitment Funnel" actions={<PanelLink to="/pipeline">Open pipeline</PanelLink>}>
              {data.funnel[0].count ? <FunnelChart steps={data.funnel} /> : <EmptyState title="No leads match these filters" />}
            </SectionCard>
            <SectionCard title="Receivables Aging" actions={<PanelLink to="/soon/finance">Open finance</PanelLink>}>
              {data.receivables.some((r) => r.amount) ? (
                <VerticalBarChart data={data.receivables} labelKey="bucket" valueKey="amount" label="Receivables aging" colors={AGING_COLORS} />
              ) : (
                <EmptyState title="No receivables match these filters" />
              )}
            </SectionCard>
            <SectionCard title="Cash Collected — Trend" className="self-start">
              {data.student_count ? (
                <AreaTrendChart data={data.cash_collections} valueKey="collected" label="Cash collected by month" labelFor={(d, long) => formatDate(`${d.month}-15`, long ? 'MMMM yyyy' : 'MMM')} />
              ) : (
                <EmptyState title="No collections match these filters" />
              )}
            </SectionCard>
            <SectionCard title="Quick Links">
              <div className="grid gap-3 sm:grid-cols-2">
                {data.quick_links.map((q) => {
                  const Icon = QUICK_ICONS[q.key]
                  return (
                    <Link key={q.key} to={q.to} className="rounded-lg border p-4 transition hover:border-brand-200 hover:bg-brand-50/40">
                      <Icon className="size-5 text-brand-600" />
                      <span className="mt-2 block text-sm font-semibold">{q.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {q.alerts} {q.alert_label}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </SectionCard>
          </div>

          <NewsPanel items={data.news} now={now} onTask={(item) => setNewsTask(item)} />
          <ActivityDialog key={newsTask ? `news-${newsTask.id}` : 'news-closed'} state={newsTask ? { mode: 'assign', initial: `Review: ${newsTask.title}` } : null} managers={data.filters.managers} onClose={() => setNewsTask(null)} />
        </div>
      )}
    </>
  )
}

