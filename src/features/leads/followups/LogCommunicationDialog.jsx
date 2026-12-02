import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { fromDateTimeInput, toDateTimeInput } from '@/lib/format'
import { useClock, useLookups } from '@/lib/query'
import { useLogCommunication } from '../api'
import { DateTimePicker } from '@/components/common/DatePicker'

function LogForm({ lead, initialType, onDone, onPromptNextAction }) {
  const { data: lookups } = useLookups()
  const { now } = useClock()
  const [form, setForm] = useState({
    communication_type: initialType ?? 'Phone',
    direction: 'Outbound',
    communication_outcome: '',
    subject: '',
    message_content: '',
    occurred_at: toDateTimeInput(now),
    opted_out: false,
  })
  const [errors, setErrors] = useState({})
  const log = useLogCommunication({
    success: 'Interaction logged',
    onSuccess: (data) => {
      onDone()
      if (data.prompt_next_action) onPromptNextAction?.()
    },
    onError: (error) => (error.status === 422 ? setErrors(error.errors) : toast.error(error.message)),
  })
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const outcomes = lookups?.communication_outcomes[form.communication_type] ?? []

  const submit = (e) => {
    e.preventDefault()
    if (!form.communication_outcome) {
      setErrors({ communication_outcome: 'Select the outcome.' })
      return
    }
    log.mutate({ leadId: lead.lead_id, ...form, occurred_at: fromDateTimeInput(form.occurred_at) })
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type" htmlFor="communication_type" required>
          <NativeSelect
            id="communication_type"
            value={form.communication_type}
            onChange={(e) => setForm((f) => ({ ...f, communication_type: e.target.value, communication_outcome: '' }))}
          >
            {lookups?.communication_types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Direction" htmlFor="direction" required>
          <NativeSelect id="direction" value={form.direction} onChange={set('direction')}>
            <option>Outbound</option>
            <option>Inbound</option>
          </NativeSelect>
        </Field>
        <Field label="Outcome" htmlFor="communication_outcome" required error={errors.communication_outcome}>
          <NativeSelect id="communication_outcome" value={form.communication_outcome} onChange={set('communication_outcome')} invalid={!!errors.communication_outcome}>
            <option value="">Select outcome…</option>
            {outcomes.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="When" htmlFor="occurred_at" error={errors.occurred_at}>
          <DateTimePicker id="occurred_at" value={form.occurred_at} onChange={(v) => setForm((f) => ({ ...f, occurred_at: v }))} invalid={!!errors.occurred_at} />
        </Field>
      </div>
      <Field label="Subject" htmlFor="subject">
        <Input id="subject" value={form.subject} onChange={set('subject')} placeholder="e.g. Intake options and fees" />
      </Field>
      <Field label="Summary" htmlFor="message_content">
        <CharCounterTextarea id="message_content" maxLength={1000} value={form.message_content} onChange={set('message_content')} placeholder="What was discussed?" />
      </Field>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <Checkbox checked={form.opted_out} onCheckedChange={(v) => setForm((f) => ({ ...f, opted_out: v === true }))} />
        The lead asked not to be contacted again (opt out – stops automatic follow-up reminders)
      </label>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={log.isPending}>
          {log.isPending && <Loader2 className="animate-spin" />} Log interaction
        </Button>
      </DialogFooter>
    </form>
  )
}

export function LogCommunicationDialog({ lead, initialType, open, onOpenChange, onPromptNextAction }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Log call, email or meeting</DialogTitle>
          <DialogDescription>
            Record an interaction with {lead?.full_name}. A two-way conversation is needed to move the lead to “Contacted”.
          </DialogDescription>
        </DialogHeader>
        {open && lead && <LogForm lead={lead} initialType={initialType} onDone={() => onOpenChange(false)} onPromptNextAction={onPromptNextAction} />}
      </DialogContent>
    </Dialog>
  )
}
