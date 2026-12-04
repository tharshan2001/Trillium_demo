import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertTriangle, GraduationCap, Info, Loader2, Lock, NotebookPen, Phone, Plus, User, UserCog } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { StageBadge } from '@/components/common/badges'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { ErrorBlock, LoadingBlock, PageHeader, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDate } from '@/lib/format'
import { applyServerErrors, useApiMutation, useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'
import { useLead } from '../api'
import { ReassignDialog } from '../assignment/ReassignDialog'
import { MoveStageDialog } from '../pipeline/MoveStageDialog'

const phoneRe = /^\+?[\d\s().-]{10,20}$/

const schema = z.object({
  first_name: z.string().trim().min(1, 'First name is required.').max(100),
  last_name: z.string().trim().min(1, 'Last name is required.').max(100),
  phone_number: z
    .string()
    .trim()
    .min(1, 'Phone is required.')
    .refine((v) => phoneRe.test(v) && v.replace(/\D/g, '').length >= 10, 'Enter a valid phone number.'),
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.').max(254),
  preferred_contact_method: z.string().min(1, 'Select the preferred contact method.'),
  program_id: z.string().min(1, 'Select a program.'),
  lead_source_id: z.string().min(1, 'Select the lead source.'),
  preferred_start_date: z.string().min(1, 'Select the preferred start date.'),
  assigned_to: z.string().optional(),
  residential_status: z.string().min(1, 'Select the residential status.'),
  consent_status: z.string().min(1, 'Select the consent status.'),
  priority: z.string().min(1),
  email_opt_in: z.boolean(),
  phone_opt_in: z.boolean(),
  notes: z.string().max(1000, 'Notes must be 1,000 characters or fewer.').optional(),
})

const EMPTY = {
  first_name: '',
  last_name: '',
  phone_number: '',
  email: '',
  preferred_contact_method: '',
  program_id: '',
  lead_source_id: '',
  preferred_start_date: '',
  assigned_to: '',
  residential_status: '',
  consent_status: '',
  priority: 'Normal',
  email_opt_in: true,
  phone_opt_in: true,
  notes: '',
}

const toForm = (lead) => ({
  ...EMPTY,
  ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, lead[k] ?? EMPTY[k]])),
  program_id: String(lead.program_id ?? ''),
  lead_source_id: String(lead.lead_source_id ?? ''),
  assigned_to: String(lead.assigned_to ?? ''),
})

export function LeadFormPage() {
  const { leadId } = useParams()
  const isEdit = !!leadId
  const { data: lead, isLoading, error, refetch } = useLead(leadId)

  if (isEdit && isLoading) return <LoadingBlock />
  if (isEdit && error) return <ErrorBlock error={error} onRetry={refetch} />
  return <LeadForm key={leadId ?? 'new'} lead={isEdit ? lead : null} />
}

function LeadForm({ lead }) {
  const navigate = useNavigate()
  const { user, can } = useAuth()
  const { data: lookups } = useLookups()
  const isEdit = !!lead
  const [duplicates, setDuplicates] = useState(null)
  const [pendingValues, setPendingValues] = useState(null)
  const [softWarning, setSoftWarning] = useState(null)
  const [dialog, setDialog] = useState(null)

  const {
    register,
    control,
    handleSubmit,
    setError,
    getValues,
    reset,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(schema), defaultValues: isEdit ? toForm(lead) : EMPTY })

  useEffect(() => {
    if (!isEdit && lookups && !getValues('assigned_to')) reset({ ...getValues(), assigned_to: String(lookups.team_manager_id) }, { keepDirty: true })
  }, [lookups, isEdit, getValues, reset])

  const save = useApiMutation(
    (body) => (isEdit ? api.put(`/leads/${lead.lead_id}`, body) : api.post('/leads', body)),
    {
      onSuccess: (data) => {
        toast.success(isEdit ? 'Lead updated' : `Lead ${data.lead_number} created and assigned to ${data.assignee.name}`)
        navigate(`/leads/${data.lead_id}`)
      },
      onError: (error, body) => {
        if (error.status === 409) {
          setDuplicates(error.body.duplicates)
          setPendingValues(body)
        } else applyServerErrors(error, setError)
      },
    },
  )

  const toPayload = (values) => ({
    ...values,
    program_id: Number(values.program_id),
    lead_source_id: Number(values.lead_source_id),
    assigned_to: values.assigned_to ? Number(values.assigned_to) : undefined,
    preferred_start_date: values.preferred_start_date || null,
  })

  const checkDuplicates = async () => {
    const { email, phone_number, first_name, last_name } = getValues()
    if (!email && !phone_number) return
    try {
      const res = await api.post('/leads/check-duplicates', { email, phone_number, first_name, last_name, exclude_id: lead?.lead_id })
      setSoftWarning(res.duplicates.length ? res.duplicates : null)
    } catch {
      setSoftWarning(null)
    }
  }

  const onSubmit = (values) => save.mutate(toPayload(values))
  const notes = useWatch({ control, name: 'notes' })
  const isManager = user.role === 'TVI_TEAM_MANAGER'

  const firstName = (
    <Field label="First Name" htmlFor="first_name" required error={errors.first_name?.message}>
      <Input id="first_name" placeholder="Enter first name" aria-invalid={!!errors.first_name} {...register('first_name', { onBlur: checkDuplicates })} />
    </Field>
  )
  const lastName = (
    <Field label="Last Name" htmlFor="last_name" required error={errors.last_name?.message}>
      <Input id="last_name" placeholder="Enter last name" aria-invalid={!!errors.last_name} {...register('last_name')} />
    </Field>
  )
  const phone = (
    <Field label="Phone" htmlFor="phone_number" required error={errors.phone_number?.message}>
      <Input
        id="phone_number"
        type="tel"
        placeholder="+1 416 555 1001"
        aria-invalid={!!errors.phone_number}
        {...register('phone_number', { onBlur: checkDuplicates })}
      />
    </Field>
  )
  const email = (
    <Field label="Email" htmlFor="email" required error={errors.email?.message}>
      <Input id="email" type="email" placeholder="Enter email address" aria-invalid={!!errors.email} {...register('email', { onBlur: checkDuplicates })} />
    </Field>
  )
  const contactMethod = (
    <Field label="Preferred Contact Method" htmlFor="preferred_contact_method" required error={errors.preferred_contact_method?.message}>
      <NativeSelect id="preferred_contact_method" invalid={!!errors.preferred_contact_method} {...register('preferred_contact_method')}>
        <option value="">Select contact method</option>
        {lookups?.contact_methods.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </NativeSelect>
    </Field>
  )
  const program = (
    <Field label="Program Interest" htmlFor="program_id" required error={errors.program_id?.message}>
      <NativeSelect id="program_id" invalid={!!errors.program_id} {...register('program_id')}>
        <option value="">Select a program</option>
        {lookups?.programs.map((p) => (
          <option key={p.program_id} value={p.program_id}>
            {p.name}
          </option>
        ))}
      </NativeSelect>
    </Field>
  )
  const source = (
    <Field label="Lead Source" htmlFor="lead_source_id" required error={errors.lead_source_id?.message}>
      <NativeSelect id="lead_source_id" invalid={!!errors.lead_source_id} {...register('lead_source_id')}>
        <option value="">Select lead source</option>
        {lookups?.lead_sources.map((s) => (
          <option key={s.source_id} value={s.source_id}>
            {s.source_name}
          </option>
        ))}
      </NativeSelect>
    </Field>
  )
  const startDate = (
    <Field label="Preferred Start Date" htmlFor="preferred_start_date" required error={errors.preferred_start_date?.message}>
      <Input id="preferred_start_date" type="date" aria-invalid={!!errors.preferred_start_date} {...register('preferred_start_date')} />
    </Field>
  )
  const priority = (
    <Field label="Priority" htmlFor="priority" required>
      <NativeSelect id="priority" {...register('priority')}>
        {lookups?.priorities.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </NativeSelect>
    </Field>
  )
  const stage = (
    <Field label="Current Stage" help={isEdit ? 'Change the stage from the pipeline.' : 'Set automatically.'}>
      <div className="flex h-8 items-center justify-between rounded-lg border bg-brand-50/60 px-2.5">
        <StageBadge stage={isEdit ? lead.stage : { stage_code: 'NEW_LEAD', stage_name: 'New Lead' }} />
        {isEdit && can('leads.change_stage') ? (
          <Button type="button" variant="link" size="xs" onClick={() => setDialog('stage')}>
            Change stage
          </Button>
        ) : (
          <Lock className="size-3.5 text-muted-foreground" />
        )}
      </div>
    </Field>
  )
  const staff = (
    <Field
      label="Assigned Staff"
      htmlFor="assigned_to"
      help={isEdit ? 'Reassign from Lead Assignment.' : isManager ? 'You can assign it to a counsellor now.' : 'Auto-assigned to the Team Manager.'}
    >
      {isEdit ? (
        <div className="flex h-8 items-center justify-between rounded-lg border bg-muted/50 px-2.5 text-sm">
          {lead.assignee?.name}
          {can('leads.assign') ? (
            <Button type="button" variant="link" size="xs" onClick={() => setDialog('reassign')}>
              Reassign
            </Button>
          ) : (
            <Lock className="size-3.5 text-muted-foreground" />
          )}
        </div>
      ) : (
        <NativeSelect id="assigned_to" disabled={!isManager} {...register('assigned_to')}>
          {lookups?.staff.map((s) => (
            <option key={s.user_id} value={s.user_id}>
              {s.name}
              {s.user_id === lookups.team_manager_id ? ' (Team Manager)' : ''}
            </option>
          ))}
        </NativeSelect>
      )}
    </Field>
  )
  const residential = (
    <Field label="Residential Status" htmlFor="residential_status" required error={errors.residential_status?.message}>
      <NativeSelect id="residential_status" invalid={!!errors.residential_status} {...register('residential_status')}>
        <option value="">Select residential status</option>
        {lookups?.residential_statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </NativeSelect>
    </Field>
  )
  const consent = (
    <Field label="Consent Status" htmlFor="consent_status" required error={errors.consent_status?.message}>
      <NativeSelect id="consent_status" invalid={!!errors.consent_status} {...register('consent_status')}>
        <option value="">Select consent status</option>
        {lookups?.consent_statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </NativeSelect>
    </Field>
  )
  const noteField = (
    <Field label="Notes" htmlFor="notes" className="mt-4" error={errors.notes?.message}>
      <CharCounterTextarea
        id="notes"
        maxLength={1000}
        value={notes}
        placeholder="Add any relevant notes about this lead (e.g., interests, background, follow-up details, etc.)"
        {...register('notes')}
      />
    </Field>
  )
  const duplicateWarning = (
    <>
      {softWarning && (
        <div className="mt-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Possible duplicate:{' '}
            {softWarning.map((d, i) => (
              <span key={d.lead_id}>
                {i > 0 && ', '}
                <Link to={`/leads/${d.lead_id}`} target="_blank" className="font-semibold underline">
                  {d.full_name} ({d.lead_number})
                </Link>{' '}
                matches on {d.matched_on.join(' & ')}
              </span>
            ))}
          </span>
        </div>
      )}
    </>
  )
  const preferences = (
    <fieldset className="mt-4 grid gap-2">
      <legend className="mb-1 text-xs font-semibold">Communication Preferences</legend>
      {[
        ['email_opt_in', 'Receive email communications (e.g., program updates, next steps)'],
        ['phone_opt_in', 'Receive phone/SMS communications (e.g., reminders, follow-ups)'],
      ].map(([name, label]) => (
        <Controller
          key={name}
          name={name}
          control={control}
          render={({ field }) => (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
              {label}
            </label>
          )}
        />
      ))}
    </fieldset>
  )

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit Lead' : 'Add New Lead'}
        breadcrumbs={[
          { label: 'Lead Management', to: '/leads' },
          ...(isEdit ? [{ label: lead.full_name, to: `/leads/${lead.lead_id}` }] : []),
          { label: isEdit ? 'Edit Lead' : 'Add New Lead' },
        ]}
      />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
        {isEdit ? (
          <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Personal Information" icon={User}>
            <div className="grid gap-4 sm:grid-cols-2">
              {firstName}
              {lastName}
            </div>
          </SectionCard>
          <SectionCard title="Contact Details" icon={Phone}>
            <div className="grid gap-4 sm:grid-cols-2">
              {phone}
              {email}
              {contactMethod}
            </div>
            {duplicateWarning}
          </SectionCard>
          <SectionCard title="Recruitment Details" icon={GraduationCap}>
            <div className="grid gap-4 sm:grid-cols-2">
              {program}
              {source}
              {startDate}
            </div>
          </SectionCard>
          <SectionCard title="Assignment & Follow-Up" icon={UserCog}>
            <div className="grid gap-4 sm:grid-cols-2">
              {stage}
              {staff}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Next Follow-Up Date" help="Add or reschedule it under Follow-Ups so the reason is recorded.">
                <div className="flex h-8 items-center justify-between rounded-lg border bg-muted/50 px-2.5 text-sm">
                  {lead?.next_follow_up ? formatDate(lead.next_follow_up.due_at) : 'Not scheduled'}
                  <Button type="button" variant="link" size="xs" asChild>
                    <Link to={`/leads/${lead?.lead_id}/follow-ups`}>Manage</Link>
                  </Button>
                </div>
              </Field>
              {priority}
            </div>
          </SectionCard>
          <SectionCard title="Additional Details" icon={Info}>
            <div className="grid gap-4 sm:grid-cols-2">
              {consent}
              {residential}
            </div>
            {preferences}
          </SectionCard>
          <SectionCard title="Additional Notes" icon={NotebookPen}>
            {noteField}
          </SectionCard>
          </div>
        ) : (
          <>
        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Personal Information" description="Basic contact details for the prospective student." icon={User}>
            <div className="grid gap-4 sm:grid-cols-2">
              {firstName}
              {lastName}
              {phone}
              {email}
              {contactMethod}
            </div>
            {duplicateWarning}
          </SectionCard>
          <SectionCard title="Recruitment Details" description="Program and recruitment information for this lead." icon={GraduationCap}>
            <div className="grid gap-4 sm:grid-cols-2">
              {program}
              {source}
              {startDate}
              {priority}
            </div>
          </SectionCard>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Assignment & Stage" description="New leads start at New Lead and go to the TVI Team Manager." icon={UserCog}>
            <div className="grid gap-4 sm:grid-cols-2">
              {stage}
              {staff}
            </div>
          </SectionCard>
          <SectionCard title="Additional Information" description="Status, consents, and any relevant notes." icon={NotebookPen}>
            <div className="grid gap-4 sm:grid-cols-2">
              {residential}
              {consent}
            </div>
            {preferences}
            <div className="mt-4">{noteField}</div>
          </SectionCard>
        </div>
          </>
        )}

        <div className={cn('flex items-center gap-2', isEdit && 'flex-row-reverse')}>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" /> : !isEdit && <Plus />} {isEdit ? 'Save Changes' : 'Save Lead'}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate(isEdit ? `/leads/${lead.lead_id}` : '/leads')}>
            Cancel
          </Button>
          {isEdit && isDirty && (
            <span className="mr-auto flex items-center gap-1 text-xs text-muted-foreground">
              <Info className="size-3.5" /> Unsaved changes
            </span>
          )}
        </div>
      </form>

      <Dialog open={!!duplicates} onOpenChange={(open) => !open && setDuplicates(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-amber-500" /> Possible duplicate lead
            </DialogTitle>
            <DialogDescription>These leads share contact details with the one you are saving.</DialogDescription>
          </DialogHeader>
          <ul className="divide-y rounded-lg border">
            {duplicates?.map((d) => (
              <li key={d.lead_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {d.full_name} <span className="text-xs text-muted-foreground">{d.lead_number}</span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d.email} · {d.phone_number} · {d.stage_name} · {d.assignee?.name}
                  </p>
                  <p className="text-[11px] text-amber-700">Matches on {d.matched_on.join(' & ')}</p>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/leads/${d.lead_id}`}>Open</Link>
                </Button>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDuplicates(null)}>
              Go back and edit
            </Button>
            <Button
              onClick={() => {
                setDuplicates(null)
                save.mutate({ ...pendingValues, confirm_duplicate: true })
              }}
            >
              Save anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isEdit && (
        <>
          <MoveStageDialog lead={lead} open={dialog === 'stage'} onOpenChange={(o) => !o && setDialog(null)} />
          <ReassignDialog lead={lead} open={dialog === 'reassign'} onOpenChange={(o) => !o && setDialog(null)} />
        </>
      )}
    </>
  )
}
