import { useState } from 'react'
import { ArrowRight, ArrowRightLeft, History, Pencil, Users } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StageBadge } from '@/components/common/badges'
import { EmptyState, LoadingBlock, Pager, SectionCard } from '@/components/common/layout'
import { formatDate, formatDateTime } from '@/lib/format'
import { useLookups } from '@/lib/query'
import { useLeadActivity, useLeadAssignments, useLeadAudit, useStageChanges } from '../api'
import { ActivityTimeline } from '../components/ActivityTimeline'

const FIELD_LABELS = {
  first_name: 'First name',
  last_name: 'Last name',
  phone_number: 'Phone',
  email: 'Email',
  preferred_contact_method: 'Preferred contact method',
  program_id: 'Program interest',
  lead_source_id: 'Lead source',
  preferred_start_date: 'Preferred start date',
  consent_status: 'Consent status',
  residential_status: 'Residential status',
  priority: 'Priority',
  notes: 'Notes',
  email_opt_in: 'Email opt-in',
  phone_opt_in: 'Phone/SMS opt-in',
  current_stage: 'Stage',
  assigned_to: 'Assigned staff',
  reason: 'Reason',
}

function useValueFormatter() {
  const { data: lookups } = useLookups()
  return (field, value) => {
    if (value === null || value === undefined || value === '') return '—'
    if (field === 'program_id') return lookups?.programs.find((p) => p.program_id === value)?.name ?? value
    if (field === 'lead_source_id') return lookups?.lead_sources.find((s) => s.source_id === value)?.source_name ?? value
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'
    return String(value)
  }
}

export function HistoryTab() {
  const { lead } = useOutletContext()
  const [stagePage, setStagePage] = useState(1)
  const stages = useStageChanges({ lead_id: lead.lead_id, per_page: 8, page: stagePage })
  const assignments = useLeadAssignments(lead.lead_id)
  const audit = useLeadAudit(lead.lead_id)
  const activity = useLeadActivity(lead.lead_id, { per_page: 100 })
  const format = useValueFormatter()
  const updates = (audit.data?.data ?? []).filter((a) => a.action === 'updated')

  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <SectionCard title="Pipeline Stage History" icon={ArrowRightLeft}>
        {stages.isLoading ? (
          <LoadingBlock />
        ) : !stages.data?.data.length ? (
          <EmptyState title="No stage changes yet" description={`Created at ${formatDateTime(lead.created_at)} as New Lead.`} />
        ) : (
          <>
            <Table>
              <TableHeader className="[&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground">
                <TableRow>
                  <TableHead>Stage Change</TableHead>
                  <TableHead>Changed By</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Date &amp; Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stages.data.data.map((h) => (
                  <TableRow key={h.history_id} className="text-[13px]">
                    <TableCell>
                      <span className="flex items-center gap-1.5">
                        <StageBadge stage={h.from_stage} /> <ArrowRight className="size-3 text-muted-foreground" /> <StageBadge stage={h.to_stage} />
                      </span>
                    </TableCell>
                    <TableCell>{h.changed_by_user?.name ?? 'System'}</TableCell>
                    <TableCell className="max-w-56 text-xs text-muted-foreground">
                      {h.change_reason ?? '—'}
                      {h.review_date && <span className="block">Review: {formatDate(h.review_date)}</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTime(h.changed_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager meta={stages.data.meta} label="changes" onPageChange={setStagePage} />
          </>
        )}
      </SectionCard>

      <SectionCard title="Assignment History" icon={Users}>
        {assignments.isLoading ? (
          <LoadingBlock />
        ) : (
          <Table>
            <TableHeader className="[&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground">
              <TableRow>
                <TableHead>Assigned To</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>By</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Period</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.data?.data.map((a) => (
                <TableRow key={a.assignment_id} className="text-[13px]">
                  <TableCell className="font-medium">{a.assignee?.name}</TableCell>
                  <TableCell>{a.assignment_method}</TableCell>
                  <TableCell>{a.assigner?.name ?? 'System'}</TableCell>
                  <TableCell className="max-w-48 text-xs text-muted-foreground">{a.assignment_reason ?? '—'}</TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    {formatDateTime(a.assigned_at)}
                    <br />
                    <span className="text-muted-foreground">{a.unassigned_at ? `to ${formatDateTime(a.unassigned_at)}` : 'Current'}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionCard>

      <SectionCard title="Update History" icon={Pencil} description="Previous and updated values for edited lead details.">
        {audit.isLoading ? (
          <LoadingBlock />
        ) : !updates.length ? (
          <EmptyState title="No edits yet" />
        ) : (
          <ul className="grid gap-3">
            {updates.map((entry) => (
              <li key={entry.audit_id} className="rounded-lg border p-3">
                <p className="mb-2 text-xs text-muted-foreground">
                  {entry.performer?.name ?? 'System'} · {formatDateTime(entry.performed_at)}
                </p>
                <dl className="grid gap-1 text-[13px]">
                  {Object.entries(entry.changes ?? {}).map(([field, change]) => (
                    <div key={field} className="grid grid-cols-[140px_1fr] gap-2">
                      <dt className="text-muted-foreground">{FIELD_LABELS[field] ?? field}</dt>
                      <dd>
                        <span className="text-muted-foreground line-through">{format(field, change.from)}</span> → <span className="font-medium">{format(field, change.to)}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="All Activity" icon={History}>
        {activity.isLoading ? <LoadingBlock /> : <ActivityTimeline items={activity.data?.data ?? []} />}
      </SectionCard>
    </div>
  )
}
