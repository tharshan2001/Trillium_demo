import { CheckCircle2, CircleDashed, FileSignature, FlaskConical, FolderOpen, Send, Wallet } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { StageBadge, StatusPill } from '@/components/common/badges'
import { DetailRow, ErrorBlock, LoadingBlock, PageHeader, SectionCard } from '@/components/common/layout'
import { api } from '@/lib/api-client'
import { formatDateTime } from '@/lib/format'
import { useApiMutation } from '@/lib/query'
import { useApplication } from '../api'

function Milestone({ done, label, at }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      {done ? <CheckCircle2 className="size-4 text-emerald-600" /> : <CircleDashed className="size-4 text-muted-foreground" />}
      <span className={done ? 'font-medium' : 'text-muted-foreground'}>{label}</span>
      {at && <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(at)}</span>}
    </li>
  )
}

/** Read-only application summary. Full Application Management (SRS §3.5) is a later release. */
export function ApplicationPage() {
  const { applicationId } = useParams()
  const { data: app, isLoading, error, refetch } = useApplication(applicationId)
  const simulate = useApiMutation((action) => api.post(`/applications/${applicationId}/simulate`, { action }), {
    onSuccess: (data) => toast.success(data.message),
  })

  if (isLoading) return <LoadingBlock />
  if (error) return <ErrorBlock error={error} onRetry={refetch} />

  return (
    <>
      <PageHeader
        title={`Application ${app.application_number}`}
        icon={FolderOpen}
        breadcrumbs={[{ label: 'Lead Management', to: '/leads' }, { label: app.lead.full_name, to: `/leads/${app.lead_id}` }, { label: app.application_number }]}
        description="Read-only summary. Application review and enrollment screens are part of the next release (SRS §3.5)."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Application">
          <dl>
            <DetailRow label="Status">
              <StatusPill status={app.status} />
            </DetailRow>
            <DetailRow label="Applicant">
              <Link to={`/leads/${app.lead_id}`} className="text-brand-600 hover:underline">
                {app.lead.full_name} ({app.lead.lead_number})
              </Link>
            </DetailRow>
            <DetailRow label="Lead Stage">
              <StageBadge stage={app.lead.stage} />
            </DetailRow>
            <DetailRow label="Program">{app.program?.name}</DetailRow>
            <DetailRow label="Intake">{app.intake?.name}</DetailRow>
            <DetailRow label="Application Type">{app.application_type}</DetailRow>
            <DetailRow label="Owner">{app.owner?.name}</DetailRow>
            <DetailRow label="Student ID">{app.student_id}</DetailRow>
            <DetailRow label="Created">{formatDateTime(app.created_at)}</DetailRow>
          </dl>
        </SectionCard>
        <SectionCard title="Progress">
          <ul className="grid gap-2.5">
            <Milestone done label="Application created" at={app.created_at} />
            <Milestone done={!!app.submitted_at} label="Submitted by applicant" at={app.submitted_at} />
            <Milestone done={!!app.decision_recorded_at} label="Admissions decision recorded" at={app.decision_recorded_at} />
            <Milestone done={!!app.deposit_confirmed_at} label="Deposit confirmed by Finance" at={app.deposit_confirmed_at} />
            <Milestone done={!!app.contract_signed_at} label="Enrollment contract signed" at={app.contract_signed_at} />
          </ul>
          <div className="mt-5 rounded-lg border border-dashed p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
              <FlaskConical className="size-3.5 text-brand-500" /> Demo: simulate events from other modules
            </p>
            <p className="mb-3 text-xs text-muted-foreground">These steps belong to the applicant, Finance and DocuSign. They unlock the later pipeline stages for the demo.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={app.status !== 'Draft' || simulate.isPending} onClick={() => simulate.mutate('submit')}>
                <Send /> Applicant submits
              </Button>
              <Button size="sm" variant="outline" disabled={!!app.deposit_confirmed_at || simulate.isPending} onClick={() => simulate.mutate('deposit')}>
                <Wallet /> Finance confirms deposit
              </Button>
              <Button size="sm" variant="outline" disabled={!!app.contract_signed_at || simulate.isPending} onClick={() => simulate.mutate('contract')}>
                <FileSignature /> Contract signed
              </Button>
            </div>
          </div>
        </SectionCard>
      </div>
    </>
  )
}
