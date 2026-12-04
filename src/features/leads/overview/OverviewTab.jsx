import { AlertTriangle, CalendarClock, FileText, FolderOpen, GraduationCap, History, Info, Phone, User } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { Button } from '@/components/ui/button'
import { Pill, PriorityBadge, SourceBadge, StageBadge, StatusPill } from '@/components/common/badges'
import { DetailRow, EmptyState, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDate, formatDateTime } from '@/lib/format'
import { useLeadActivity } from '../api'
import { ActivityTimeline } from '../components/ActivityTimeline'

export function OverviewTab() {
  const { lead, openDialog } = useOutletContext()
  const { can } = useAuth()
  const { data: activity, isLoading } = useLeadActivity(lead.lead_id, { per_page: 6 })

  return (
    <div className="grid gap-4">
      {lead.overdue_task_count > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          <AlertTriangle className="size-4" />
          {lead.overdue_task_count} overdue follow-up{lead.overdue_task_count > 1 ? 's' : ''}.
          <Link to="follow-ups" className="font-semibold underline">
            Review follow-ups
          </Link>
        </div>
      )}
      {lead.needs_next_action && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <Info className="size-4" /> No next action is scheduled for this active lead.
          {can('tasks.manage') && (
            <Button size="xs" variant="outline" className="bg-white" onClick={() => openDialog('followup-prompt')}>
              Schedule next action
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-4 min-[1380px]:grid-cols-[1fr_290px]">
        <div className="grid content-start gap-4 lg:grid-cols-2">
          <SectionCard title="Personal Information" icon={User}>
            <dl>
              <DetailRow label="First Name">{lead.first_name}</DetailRow>
              <DetailRow label="Last Name">{lead.last_name}</DetailRow>
              <DetailRow label="Residential Status">{lead.residential_status}</DetailRow>
              <DetailRow label="Consent Status">
                <Pill tone={lead.consent_status === 'Consented' ? 'green' : 'yellow'}>{lead.consent_status}</Pill>
              </DetailRow>
            </dl>
          </SectionCard>
          <SectionCard title="Contact Information" icon={Phone}>
            <dl>
              <DetailRow label="Phone">
                <a href={`tel:${lead.phone_number}`} className="text-brand-600 hover:underline">
                  {lead.phone_number}
                </a>
              </DetailRow>
              <DetailRow label="Email">
                <a href={`mailto:${lead.email}`} className="text-brand-600 hover:underline">
                  {lead.email}
                </a>
              </DetailRow>
              <DetailRow label="Preferred Contact Method">
                <Pill tone="neutral">{lead.preferred_contact_method}</Pill>
              </DetailRow>
              <DetailRow label="Communication">
                {lead.opted_out ? <Pill tone="red">Opted out</Pill> : [lead.email_opt_in && 'Email', lead.phone_opt_in && 'Phone/SMS'].filter(Boolean).join(', ') || 'None'}
              </DetailRow>
            </dl>
          </SectionCard>
          <SectionCard title="Academic / Program Interest" icon={GraduationCap}>
            <dl>
              <DetailRow label="Program Interest">{lead.program?.name}</DetailRow>
              <DetailRow label="Preferred Start Date">{formatDate(lead.preferred_start_date)}</DetailRow>
              <DetailRow label="Estimated Tuition">{lead.estimated_tuition_value ? `$${Number(lead.estimated_tuition_value).toLocaleString()}` : '—'}</DetailRow>
            </dl>
          </SectionCard>
          <SectionCard title="Recruitment Information" icon={FileText}>
            <dl>
              <DetailRow label="Lead Source">
                <SourceBadge source={lead.source} />
              </DetailRow>
              <DetailRow label="Lead ID">{lead.lead_number}</DetailRow>
              <DetailRow label="Current Stage">
                <span className="flex flex-wrap items-center gap-2">
                  <StageBadge stage={lead.stage} />
                  <span className="text-xs text-muted-foreground">{lead.days_in_stage}d in stage</span>
                </span>
              </DetailRow>
              <DetailRow label="Priority">
                <PriorityBadge priority={lead.priority} />
              </DetailRow>
              <DetailRow label="Captured">{formatDateTime(lead.created_at)}</DetailRow>
              {lead.lost_reason && <DetailRow label="Closure Reason">{lead.lost_reason.reason_name}</DetailRow>}
              {lead.review_date && <DetailRow label="Review Date">{formatDate(lead.review_date)}</DetailRow>}
            </dl>
          </SectionCard>
          <SectionCard title="Follow-Up Details" icon={CalendarClock}>
            <dl>
              <DetailRow label="Last Contact Date">{formatDate(lead.last_contact_at)}</DetailRow>
              <DetailRow label="Next Follow-Up Date">{lead.next_follow_up ? formatDateTime(lead.next_follow_up.due_at) : 'Not scheduled'}</DetailRow>
              <DetailRow label="Next Action">{lead.next_follow_up?.subject}</DetailRow>
              <DetailRow label="Open Follow-Ups">
                {lead.open_task_count}
                {lead.overdue_task_count > 0 && <span className="ml-2 text-xs text-red-600">({lead.overdue_task_count} overdue)</span>}
              </DetailRow>
            </dl>
          </SectionCard>
          <SectionCard title="Notes Summary" icon={FileText}>
            <p className="text-sm whitespace-pre-line text-muted-foreground">{lead.notes || 'No notes yet.'}</p>
          </SectionCard>
          {lead.application && (
            <SectionCard
              title="Linked Application"
              icon={FolderOpen}
              className="lg:col-span-2"
              actions={
                <Button size="xs" variant="outline" asChild>
                  <Link to={`/applications/${lead.application.application_id}`}>View application</Link>
                </Button>
              }
            >
              <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                <span>
                  <span className="text-muted-foreground">Application: </span>
                  <span className="font-semibold">{lead.application.application_number}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">Intake: </span>
                  {lead.application.intake?.name}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">Status: </span>
                  <StatusPill status={lead.application.status} />
                </span>
              </div>
            </SectionCard>
          )}
        </div>

        <SectionCard
          title="Activity / History"
          icon={History}
          actions={
            <Link to="history" className="text-xs font-semibold text-brand-600 hover:underline">
              View all
            </Link>
          }
          className="content-start self-start"
        >
          {isLoading ? <LoadingBlock /> : activity?.data.length ? <ActivityTimeline items={activity.data} compact /> : <EmptyState title="No activity yet" />}
        </SectionCard>
      </div>
    </div>
  )
}
