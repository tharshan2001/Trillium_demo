import { useState } from 'react'
import { ArrowRight, Info, Loader2, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { StageBadge } from '@/components/common/badges'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { useAuth } from '@/features/auth/AuthProvider'
import { STAGE_BY_CODE, STAGE_REQUIREMENTS, STAGES } from '@/lib/constants'
import { fromDateTimeInput } from '@/lib/format'
import { useLookups } from '@/lib/query'
import { useMoveStage } from '../api'

const REASON_LABELS = {
  ACCEPTED: 'Admissions decision note',
  DEFERRED: 'Deferral reason',
  INACTIVE: 'Inactivity reason',
}

function MoveStageForm({ lead, initialStage, onDone }) {
  const { can } = useAuth()
  const { data: lookups } = useLookups()
  const [toCode, setToCode] = useState(initialStage ?? '')
  const [form, setForm] = useState({ reason: '', details: '', lost_reason_id: '', review_date: '', revised_intake_date: '', next_subject: '', next_due: '' })
  const [serverError, setServerError] = useState(null)
  const move = useMoveStage({
    success: (data) => `${data.full_name} moved to ${data.stage.stage_name}`,
    onSuccess: onDone,
    onError: (error) => {
      if (error.status === 422) setServerError(error.body)
      else toast.error(error.message)
    },
  })

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const errors = serverError?.errors ?? {}
  const target = STAGE_BY_CODE[toCode]
  const options = STAGES.filter((s) => s.stage_code !== lead.stage.stage_code).filter(
    (s) => s.stage_code !== 'STARTED_PROGRAM' || can('leads.confirm_start'),
  )

  const submit = (e) => {
    e.preventDefault()
    setServerError(null)
    if (!toCode) {
      setServerError({ errors: { to_stage_code: 'Select the new stage.' } })
      return
    }
    move.mutate({
      leadId: lead.lead_id,
      to_stage_code: toCode,
      reason: form.reason || undefined,
      details: form.details || undefined,
      lost_reason_id: form.lost_reason_id ? Number(form.lost_reason_id) : undefined,
      review_date: form.review_date || undefined,
      revised_intake_date: form.revised_intake_date || undefined,
      next_action: form.next_subject && form.next_due ? { subject: form.next_subject, due_at: fromDateTimeInput(form.next_due) } : undefined,
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-3 text-sm">
        <span className="font-medium">{lead.full_name}</span>
        <span className="text-muted-foreground">({lead.lead_number})</span>
        <span className="ml-auto flex items-center gap-2">
          <StageBadge stage={lead.stage} />
          <ArrowRight className="size-3.5 text-muted-foreground" />
          {target ? <StageBadge stage={target} /> : <span className="text-xs text-muted-foreground">Select stage</span>}
        </span>
      </div>

      <Field label="Move to stage" htmlFor="to_stage" required error={errors.to_stage_code}>
        <NativeSelect
          id="to_stage"
          value={toCode}
          invalid={!!errors.to_stage_code}
          onChange={(e) => {
            setToCode(e.target.value)
            setServerError(null)
          }}
        >
          <option value="">Select a stage…</option>
          {options.map((s) => (
            <option key={s.stage_code} value={s.stage_code}>
              {s.stage_name}
            </option>
          ))}
        </NativeSelect>
      </Field>

      {target && (
        <div className="flex gap-2 rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-xs text-brand-800">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <span className="font-semibold">Minimum requirement: </span>
            {STAGE_REQUIREMENTS[toCode]}
          </span>
        </div>
      )}

      {toCode === 'LOST' && (
        <>
          <Field label="Closure reason" htmlFor="lost_reason" required error={errors.lost_reason_id}>
            <NativeSelect id="lost_reason" value={form.lost_reason_id} onChange={set('lost_reason_id')} invalid={!!errors.lost_reason_id}>
              <option value="">Select a reason…</option>
              {lookups?.lost_reasons.map((r) => (
                <option key={r.reason_id} value={r.reason_id}>
                  {r.reason_name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Closure details" htmlFor="details">
            <CharCounterTextarea id="details" maxLength={500} value={form.details} onChange={set('details')} placeholder="Optional context for the closure" />
          </Field>
        </>
      )}

      {REASON_LABELS[toCode] && (
        <Field label={REASON_LABELS[toCode]} htmlFor="reason" required error={errors.reason}>
          <CharCounterTextarea id="reason" maxLength={500} value={form.reason} onChange={set('reason')} aria-invalid={!!errors.reason} />
        </Field>
      )}

      {toCode === 'DEFERRED' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Revised intake date" htmlFor="revised_intake_date" error={errors.revised_intake_date}>
            <Input id="revised_intake_date" type="date" value={form.revised_intake_date} onChange={set('revised_intake_date')} />
          </Field>
          <Field label="Review date" htmlFor="review_date" error={errors.review_date} help="Enter at least one date.">
            <Input id="review_date" type="date" value={form.review_date} onChange={set('review_date')} aria-invalid={!!errors.review_date} />
          </Field>
        </div>
      )}

      {toCode === 'INACTIVE' && (
        <Field label="Review date" htmlFor="review_date" required error={errors.review_date}>
          <Input id="review_date" type="date" value={form.review_date} onChange={set('review_date')} aria-invalid={!!errors.review_date} />
        </Field>
      )}

      {toCode === 'INTERESTED' && (
        <div className="grid gap-3 rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Next action – required if the lead has no upcoming follow-up.</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
            <Field label="Next action" htmlFor="next_subject" error={errors.next_action}>
              <Input id="next_subject" value={form.next_subject} onChange={set('next_subject')} placeholder="e.g. Call to confirm intake" aria-invalid={!!errors.next_action} />
            </Field>
            <Field label="Due" htmlFor="next_due">
              <Input id="next_due" type="datetime-local" value={form.next_due} onChange={set('next_due')} />
            </Field>
          </div>
        </div>
      )}

      {target && !['LOST', 'INTERESTED'].includes(toCode) && !REASON_LABELS[toCode] && (
        <Field label="Note" htmlFor="reason" help="Optional – saved in the stage history.">
          <CharCounterTextarea id="reason" maxLength={500} value={form.reason} onChange={set('reason')} />
        </Field>
      )}

      {serverError?.missing?.length > 0 && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          <p className="mb-1 flex items-center gap-1.5 font-semibold">
            <XCircle className="size-3.5" /> {serverError.message}
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            {serverError.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={move.isPending}>
          {move.isPending && <Loader2 className="animate-spin" />} Move Stage
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Change a lead's pipeline stage with the SRS minimum-requirement checks. */
export function MoveStageDialog({ lead, initialStage, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Change Stage</DialogTitle>
          <DialogDescription>Stage changes are validated and recorded in the pipeline history.</DialogDescription>
        </DialogHeader>
        {lead && open && <MoveStageForm key={`${lead.lead_id}-${initialStage}`} lead={lead} initialStage={initialStage} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
