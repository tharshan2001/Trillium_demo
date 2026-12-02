import { useState } from 'react'
import { CheckCircle2, ExternalLink, GraduationCap, Hash, Loader2, CalendarDays, User, XCircle, CircleDashed } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatusPill } from '@/components/common/badges'
import { Field, NativeSelect } from '@/components/common/form'
import { LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDateTime } from '@/lib/format'
import { useApiMutation, useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'
import { useConversionChecks, useConversions } from '../api'

function ApplicationSummary({ application, leadNumber, fresh }) {
  return (
    <div className="flex flex-col items-center text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-emerald-50">
        <CheckCircle2 className="size-8 text-emerald-600" />
      </span>
      <h3 className="mt-3 text-lg font-semibold">{fresh ? 'Application created' : 'Application linked'}</h3>
      <p className="text-sm text-muted-foreground">{fresh ? 'The lead has been converted to an application.' : 'This lead already has an application.'}</p>
      <dl className="mt-4 w-full divide-y rounded-lg border text-left text-sm">
        {[
          [Hash, 'Application ID', <StatusPill key="a" status={application.status} className="mr-2" />, application.application_number],
          [User, 'Lead ID', null, leadNumber],
          [GraduationCap, 'Program', null, application.program?.name],
          [CalendarDays, 'Intake', null, application.intake?.name],
        ].map(([Icon, label, extra, value]) => (
          <div key={label} className="flex items-center gap-3 px-3 py-2">
            <Icon className="size-4 text-ink-400" aria-hidden />
            <dt className="flex-1 text-muted-foreground">{label}</dt>
            <dd className="font-medium">
              {extra}
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex w-full gap-2">
        <Button variant="outline" className="flex-1" asChild>
          <Link to={`/applications/${application.application_id}`}>
            <ExternalLink /> View application
          </Link>
        </Button>
        <Button variant="ghost" className="flex-1" asChild>
          <Link to="/soon/applications">All applications</Link>
        </Button>
      </div>
    </div>
  )
}

export function ConversionTab() {
  const { lead } = useOutletContext()
  const { can, user } = useAuth()
  const { data: lookups } = useLookups()
  const checks = useConversionChecks(lead.lead_id)
  const conversions = useConversions(lead.lead_id)
  const [created, setCreated] = useState(null)
  const [errors, setErrors] = useState({})
  const [form, setForm] = useState({
    program_id: String(lead.program_id ?? ''),
    intake_id: '',
    application_type: 'New Application',
    owner_id: String(lead.is_unassigned ? user.user_id : lead.assigned_to),
  })
  const convert = useApiMutation((body) => api.post(`/leads/${lead.lead_id}/convert`, body), {
    success: (data) => `Application ${data.application.application_number} created`,
    onSuccess: (data) => setCreated(data.application),
    onError: (error) => {
      if (error.status === 422 && error.errors) setErrors(error.errors)
      else toast.error(error.message)
    },
  })
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const application = created ?? checks.data?.application

  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (!form.program_id) next.program_id = 'Select the program.'
    if (!form.intake_id) next.intake_id = 'Select the intake.'
    setErrors(next)
    if (Object.keys(next).length) return
    convert.mutate({ ...form, program_id: Number(form.program_id), intake_id: Number(form.intake_id), owner_id: Number(form.owner_id) })
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        <SectionCard title="Convert to application" description="Creates an application from this lead and moves it to Application Started.">
          {checks.isLoading ? (
            <LoadingBlock />
          ) : (
            <form onSubmit={submit} className="grid gap-4">
              <fieldset disabled={!!application || !can('leads.convert')} className="grid gap-4 sm:grid-cols-2">
                <Field label="Program" htmlFor="cv_program" required error={errors.program_id}>
                  <NativeSelect id="cv_program" value={form.program_id} onChange={set('program_id')} invalid={!!errors.program_id}>
                    <option value="">Select program…</option>
                    {lookups?.programs.map((p) => (
                      <option key={p.program_id} value={p.program_id}>
                        {p.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Intake" htmlFor="cv_intake" required error={errors.intake_id}>
                  <NativeSelect id="cv_intake" value={form.intake_id} onChange={set('intake_id')} invalid={!!errors.intake_id}>
                    <option value="">Select intake…</option>
                    {lookups?.intakes.map((i) => (
                      <option key={i.intake_id} value={i.intake_id}>
                        {i.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Application Type" htmlFor="cv_type" required error={errors.application_type}>
                  <NativeSelect id="cv_type" value={form.application_type} onChange={set('application_type')}>
                    {lookups?.application_types.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Application Owner" htmlFor="cv_owner" required error={errors.owner_id}>
                  <NativeSelect id="cv_owner" value={form.owner_id} onChange={set('owner_id')}>
                    {lookups?.staff.map((s) => (
                      <option key={s.user_id} value={s.user_id}>
                        {s.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </fieldset>

              <div className={cn('rounded-lg border p-4', checks.data?.eligible ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60')}>
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  {checks.data?.eligible ? <CheckCircle2 className="size-4 text-emerald-600" /> : <CircleDashed className="size-4 text-amber-600" />}
                  Pre-Conversion Checks
                </p>
                <ul className="grid gap-1.5">
                  {checks.data?.checks.map((c) => (
                    <li key={c.key} className="flex gap-2 text-[13px]">
                      {c.passed ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      ) : c.blocking ? (
                        <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
                      ) : (
                        <CircleDashed className="mt-0.5 size-4 shrink-0 text-amber-600" />
                      )}
                      <span>
                        {c.label}
                        {c.detail && <span className="block text-xs text-muted-foreground">{c.detail}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {!application && can('leads.convert') && (
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" asChild>
                    <Link to={`/leads/${lead.lead_id}`}>Cancel</Link>
                  </Button>
                  <Button type="submit" disabled={!checks.data?.eligible || convert.isPending}>
                    {convert.isPending && <Loader2 className="animate-spin" />} Create application
                  </Button>
                </div>
              )}
            </form>
          )}
        </SectionCard>

        <SectionCard className="self-start">
          {application ? (
            <ApplicationSummary application={application} leadNumber={lead.lead_number} fresh={!!created} />
          ) : (
            <div className="grid gap-3">
              <div>
                <p className="text-sm font-semibold">Application preview</p>
                <p className="text-xs text-muted-foreground">What Create application will set up.</p>
              </div>
              <dl className="divide-y rounded-lg border text-sm">
                {[
                  ['Applicant', lead.full_name],
                  ['Programme', lookups?.programs.find((p) => p.program_id === Number(form.program_id))?.name ?? '—'],
                  ['Intake', lookups?.intakes.find((i) => i.intake_id === Number(form.intake_id))?.name ?? 'Choose an intake'],
                  ['Type', form.application_type],
                  ['Owner', lookups?.staff.find((u) => u.user_id === Number(form.owner_id))?.name ?? '—'],
                  ['Documents linked', `${lead.documents.items.filter((i) => i.document_id).length} of ${lead.documents.total} required`],
                  ['Lead moves to', 'Application Started'],
                ].map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[130px_1fr] gap-3 px-3 py-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </SectionCard>
      </div>

      {conversions.data?.data.length > 0 && (
      <SectionCard title="Conversion history">
        {(
          <Table>
            <TableHeader className="[&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground">
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Application</TableHead>
                <TableHead>Student ID</TableHead>
                <TableHead>By</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Failure Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {conversions.data.data.map((c) => (
                <TableRow key={c.conversion_id} className="text-[13px]">
                  <TableCell>{c.conversion_type}</TableCell>
                  <TableCell>
                    <StatusPill status={c.conversion_status} />
                  </TableCell>
                  <TableCell>{c.application_number ?? '—'}</TableCell>
                  <TableCell>{c.student_id ?? '—'}</TableCell>
                  <TableCell>{c.converter?.name ?? 'System'}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDateTime(c.created_at)}</TableCell>
                  <TableCell className="max-w-64 text-xs text-muted-foreground">{c.failure_reason ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionCard>
      )}
    </div>
  )
}
