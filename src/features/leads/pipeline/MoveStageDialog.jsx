import { useState } from 'react'
import { Check, Info, Loader2, Lock, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { StageBadge } from '@/components/common/badges'
import { DatePicker, DateTimePicker } from '@/components/common/DatePicker'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { LoadingBlock } from '@/components/common/layout'
import { STAGE_BY_CODE, STAGE_REQUIREMENTS } from '@/lib/constants'
import { fromDateTimeInput } from '@/lib/format'
import { useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'
import { useMoveStage, useStageOptions } from '../api'

const REASON_LABELS = {
  ACCEPTED: 'Admissions decision note',
  DEFERRED: 'Deferral reason',
  INACTIVE: 'Inactivity reason',
}

const STATE_COPY = {
  allowed: null,
  needs_input: 'Needs details',
  blocked: 'Not ready',
  not_permitted: 'Not your role',
  current: 'Current',
}

function StageList({ options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Stages" className="scrollbar-thin grid max-h-[420px] content-start gap-0.5 overflow-y-auto pr-1">
      {options.map((o) => {
        const disabled = o.state === 'current'
        const muted = o.state === 'blocked' || o.state === 'not_permitted'
        const selected = value === o.stage.stage_code
        return (
          <button
            key={o.stage.stage_code}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(o.stage.stage_code)}
            className={cn(
              'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors',
              selected ? 'bg-brand-500 text-white' : 'hover:bg-muted',
              disabled && 'cursor-default font-medium text-foreground hover:bg-transparent',
              muted && !selected && 'text-muted-foreground',
            )}
          >
            {o.state === 'current' ? (
              <Check className="size-3.5 shrink-0" aria-hidden />
            ) : muted ? (
              <Lock className="size-3.5 shrink-0 opacity-70" aria-hidden />
            ) : (
              <span className="size-3.5 shrink-0" aria-hidden />
            )}
            <span className="flex-1 truncate">{o.stage.stage_name}</span>
            {STATE_COPY[o.state] && <span className={cn('text-xs', selected ? 'text-white/70' : 'text-muted-foreground')}>{STATE_COPY[o.state]}</span>}
          </button>
        )
      })}
    </div>
  )
}

function MoveStageForm({ lead, initialStage, onDone }) {
  const { data: lookups } = useLookups()
  const { data: optionsData, isLoading } = useStageOptions(lead.lead_id)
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

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e?.target ? e.target.value : e }))
  const options = optionsData?.data ?? []
  const option = options.find((o) => o.stage.stage_code === toCode)
  const target = STAGE_BY_CODE[toCode]
  const errors = serverError?.errors ?? {}
  const blocked = option && (option.state === 'blocked' || option.state === 'not_permitted')

  const submit = (e) => {
    e.preventDefault()
    setServerError(null)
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

  if (isLoading) return <LoadingBlock rows={4} />

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-5 sm:grid-cols-[260px_minmax(0,1fr)]">
        <StageList
          options={options}
          value={toCode}
          onChange={(code) => {
            setToCode(code)
            setServerError(null)
          }}
        />

        <div className="grid content-start gap-4 sm:border-l sm:pl-5">
          {!target ? (
            <p className="text-sm text-muted-foreground">
              Choose where to move <span className="font-medium text-foreground">{lead.full_name}</span>. Stages marked “Not ready” show what is missing.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <StageBadge stage={lead.stage} />
                <span className="text-muted-foreground" aria-hidden>
                  →
                </span>
                <StageBadge stage={target} />
              </div>
              <div className="flex gap-2 rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{STAGE_REQUIREMENTS[toCode]}</span>
              </div>

              {blocked && (
                <div role="alert" className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-800">
                  <p className="mb-1 font-medium">Not ready to move yet</p>
                  <ul className="list-disc space-y-0.5 pl-5">
                    {option.missing.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {!blocked && toCode === 'LOST' && (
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
                  <Field label="Details" htmlFor="details">
                    <CharCounterTextarea id="details" maxLength={500} value={form.details} onChange={set('details')} placeholder="Optional context" />
                  </Field>
                </>
              )}

              {!blocked && REASON_LABELS[toCode] && (
                <Field label={REASON_LABELS[toCode]} htmlFor="reason" required error={errors.reason}>
                  <CharCounterTextarea id="reason" maxLength={500} value={form.reason} onChange={set('reason')} aria-invalid={!!errors.reason} />
                </Field>
              )}

              {!blocked && toCode === 'DEFERRED' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Revised intake" htmlFor="revised_intake_date">
                    <DatePicker id="revised_intake_date" value={form.revised_intake_date} onChange={set('revised_intake_date')} />
                  </Field>
                  <Field label="Review date" htmlFor="review_date" error={errors.review_date} help="Enter at least one date.">
                    <DatePicker id="review_date" value={form.review_date} onChange={set('review_date')} invalid={!!errors.review_date} />
                  </Field>
                </div>
              )}

              {!blocked && toCode === 'INACTIVE' && (
                <Field label="Review date" htmlFor="review_date" required error={errors.review_date}>
                  <DatePicker id="review_date" value={form.review_date} onChange={set('review_date')} invalid={!!errors.review_date} />
                </Field>
              )}

              {!blocked && toCode === 'INTERESTED' && (
                <div className="grid gap-3">
                  <Field label="Next step" htmlFor="next_subject" error={errors.next_action} help={option?.state === 'needs_input' ? 'Required: this lead has no upcoming follow-up.' : 'Optional: the lead already has an upcoming follow-up.'}>
                    <Input id="next_subject" value={form.next_subject} onChange={set('next_subject')} placeholder="e.g. Call to confirm intake" aria-invalid={!!errors.next_action} />
                  </Field>
                  <Field label="Due" htmlFor="next_due">
                    <DateTimePicker id="next_due" value={form.next_due} onChange={set('next_due')} />
                  </Field>
                </div>
              )}

              {!blocked && !['LOST', 'INTERESTED'].includes(toCode) && !REASON_LABELS[toCode] && (
                <Field label="Note" htmlFor="reason" help="Optional – saved in the stage history.">
                  <CharCounterTextarea id="reason" maxLength={500} value={form.reason} onChange={set('reason')} />
                </Field>
              )}

              {serverError?.missing?.length > 0 && (
                <div role="alert" className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-800">
                  <p className="mb-1 flex items-center gap-1.5 font-medium">
                    <XCircle className="size-4" aria-hidden /> {serverError.message}
                  </p>
                  <ul className="list-disc space-y-0.5 pl-5">
                    {serverError.missing.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!target || blocked || move.isPending}>
          {move.isPending && <Loader2 className="animate-spin" />} {target ? `Move to ${target.stage_name}` : 'Move'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Change a lead's stage. Every stage shows up front whether it is allowed and why not. */
export function MoveStageDialog({ lead, initialStage, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Change stage</DialogTitle>
          <DialogDescription>{lead ? `${lead.full_name} · ${lead.lead_number}` : ''}</DialogDescription>
        </DialogHeader>
        {lead && open && <MoveStageForm key={`${lead.lead_id}-${initialStage}`} lead={lead} initialStage={initialStage} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
