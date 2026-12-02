import { useState } from 'react'
import { Mail, Phone } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { Button } from '@/components/ui/button'
import { PriorityBadge, StatusPill } from '@/components/common/badges'
import { CharCounterTextarea } from '@/components/common/form'
import { EmptyState, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDate, formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAddNote, useLeadActivity } from '../api'
import { ActivityTimeline } from '../components/ActivityTimeline'

const FILTERS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'comms', label: 'Calls & emails', match: (a) => a.activity_type === 'communication_logged' },
  { key: 'notes', label: 'Notes', match: (a) => a.activity_type === 'note_added' },
  { key: 'tasks', label: 'Follow-ups', match: (a) => a.activity_type.startsWith('task_') || a.activity_type === 'escalated' },
  { key: 'stage', label: 'Stage & owner', match: (a) => ['stage_changed', 'assigned', 'lead_created', 'lead_updated'].includes(a.activity_type) },
  { key: 'docs', label: 'Documents', match: (a) => a.activity_type.startsWith('document_') || a.activity_type.startsWith('application_') },
]

function PropertyGroup({ title, children }) {
  return (
    <section className="border-b px-4 py-3.5 last:border-0">
      <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">{title}</h3>
      <dl className="grid gap-1.5">{children}</dl>
    </section>
  )
}

function Property({ label, children }) {
  return (
    <div className="grid grid-cols-[112px_1fr] items-baseline gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? '—'}</dd>
    </div>
  )
}

function Composer({ lead, onLog }) {
  const [text, setText] = useState('')
  const [error, setError] = useState(null)
  const add = useAddNote({ success: 'Note added', onSuccess: () => setText(''), onError: (e) => setError(e.errors?.note_content ?? e.message) })
  return (
    <form
      className="grid gap-2 rounded-lg border bg-white p-3"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        if (!text.trim()) return setError('Write a note first.')
        add.mutate({ leadId: lead.lead_id, note_content: text })
      }}
    >
      <CharCounterTextarea
        aria-label="Add a note"
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={`Add a note about ${lead.first_name}…`}
        className="min-h-16 border-0 p-0 shadow-none focus-visible:ring-0"
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => onLog('Phone')}>
          <Phone /> Log call
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onLog('Email')}>
          <Mail /> Log email
        </Button>
        <Button type="submit" variant="ink" size="sm" className="ml-auto" disabled={add.isPending}>
          Save note
        </Button>
      </div>
    </form>
  )
}

export function OverviewTab() {
  const { lead, openLog } = useOutletContext()
  const { can } = useAuth()
  const [filter, setFilter] = useState('all')
  const { data: activity, isLoading } = useLeadActivity(lead.lead_id, { per_page: 200 })
  const items = (activity?.data ?? []).filter(FILTERS.find((f) => f.key === filter).match)
  const consent = lead.opted_out ? 'Opted out' : [lead.email_opt_in && 'Email', lead.phone_opt_in && 'Phone/SMS'].filter(Boolean).join(', ') || 'None'

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="rounded-xl border bg-card" aria-label="Lead details">
        <PropertyGroup title="Contact">
          <Property label="Phone">
            <a href={`tel:${lead.phone_number}`} className="tabular hover:underline">
              {lead.phone_number}
            </a>
          </Property>
          <Property label="Email">
            <a href={`mailto:${lead.email}`} title={lead.email} className="block truncate hover:underline">
              {lead.email}
            </a>
          </Property>
          <Property label="Prefers">{lead.preferred_contact_method}</Property>
          <Property label="Contact consent">
            <span className={cn(lead.consent_status !== 'Consented' && 'text-amber-800')}>{lead.consent_status}</span>
            <span className="block text-xs text-muted-foreground">{consent}</span>
          </Property>
        </PropertyGroup>
        <PropertyGroup title="Programme">
          <Property label="Interest">{lead.program?.name}</Property>
          <Property label="Preferred start">{formatDate(lead.preferred_start_date)}</Property>
          <Property label="Est. tuition">{lead.estimated_tuition_value ? `$${Number(lead.estimated_tuition_value).toLocaleString()}` : '—'}</Property>
          <Property label="Residency">{lead.residential_status}</Property>
        </PropertyGroup>
        <PropertyGroup title="Recruitment">
          <Property label="Source">{lead.source?.source_name}</Property>
          <Property label="Owner">{lead.is_unassigned ? 'Awaiting assignment' : lead.assignee?.name}</Property>
          <Property label="Priority">{lead.priority === 'Normal' || lead.priority === 'Low' ? lead.priority : <PriorityBadge priority={lead.priority} />}</Property>
          <Property label="In stage">{lead.days_in_stage} days</Property>
          <Property label="Last contact">{formatDate(lead.last_contact_at)}</Property>
          <Property label="Captured">{formatDateTime(lead.created_at)}</Property>
        </PropertyGroup>
        {lead.application && (
          <PropertyGroup title="Application">
            <Property label="Number">
              <Link to={`/applications/${lead.application.application_id}`} className="font-medium hover:underline">
                {lead.application.application_number}
              </Link>
            </Property>
            <Property label="Status">
              <StatusPill status={lead.application.status} />
            </Property>
            <Property label="Intake">{lead.application.intake?.name}</Property>
          </PropertyGroup>
        )}
        {lead.notes && (
          <PropertyGroup title="Summary">
            <p className="text-sm whitespace-pre-line text-ink-700">{lead.notes}</p>
          </PropertyGroup>
        )}
      </aside>

      <SectionCard title="Activity" bodyClassName="grid gap-4 pt-2">
        {can('communications.log') && <Composer lead={lead} onLog={openLog} />}
        <div role="radiogroup" aria-label="Filter activity" className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                filter === f.key ? 'border-brand-500 bg-brand-500 text-white' : 'bg-white text-muted-foreground hover:text-foreground',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        {isLoading ? <LoadingBlock /> : items.length ? <ActivityTimeline items={items} /> : <EmptyState title="Nothing here yet" description="Try a different filter." />}
      </SectionCard>
    </div>
  )
}
