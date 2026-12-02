import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { formatDateTime, fromDateTimeInput, toDateTimeInput } from '@/lib/format'
import { api } from '@/lib/api-client'
import { queryClient, useLookups } from '@/lib/query'
import { useCancelTask, useCompleteTask, useEscalateTask, useRescheduleTask } from '../api'
import { DateTimePicker } from '@/components/common/DatePicker'

const COPY = {
  complete: { title: 'Complete follow-up', button: 'Mark complete', success: 'Follow-up completed' },
  reschedule: { title: 'Reschedule follow-up', button: 'Reschedule', success: 'Follow-up rescheduled' },
  cancel: { title: 'Cancel follow-up', button: 'Cancel follow-up', success: 'Follow-up cancelled' },
  escalate: { title: 'Escalate to Team Manager', button: 'Escalate', success: 'Escalated to the Team Manager' },
}

function ActionForm({ task, mode, onDone, onPromptNextAction }) {
  const { data: lookups } = useLookups()
  const [form, setForm] = useState({ outcome: '', other: '', notes: '', due_at: toDateTimeInput(task.due_at), reason: '' })
  const [errors, setErrors] = useState({})
  const handlers = {
    success: mode === 'complete' ? undefined : COPY[mode].success,
    onSuccess: (data) => {
      if (mode === 'complete') {
        toast.success('Follow-up completed', {
          description: task.subject,
          action: {
            label: 'Undo',
            onClick: async () => {
              await api.post(`/tasks/${task.task_id}/reopen`)
              await queryClient.invalidateQueries()
              toast('Follow-up reopened')
            },
          },
        })
      }
      onDone()
      if (mode === 'complete' && data.prompt_next_action) onPromptNextAction?.(data.lead_id)
    },
    onError: (error) => (error.status === 422 ? setErrors(error.errors) : toast.error(error.message)),
  }
  const complete = useCompleteTask(handlers)
  const reschedule = useRescheduleTask(handlers)
  const cancel = useCancelTask(handlers)
  const escalate = useEscalateTask(handlers)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const pending = complete.isPending || reschedule.isPending || cancel.isPending || escalate.isPending

  const submit = (e) => {
    e.preventDefault()
    setErrors({})
    if (mode === 'complete') {
      const outcome = form.outcome === 'Other' ? form.other : form.outcome
      if (!outcome.trim()) return setErrors({ outcome: 'Select or enter the outcome of this follow-up.' })
      complete.mutate({ taskId: task.task_id, outcome, notes: form.notes })
    } else if (mode === 'reschedule') {
      reschedule.mutate({ taskId: task.task_id, due_at: fromDateTimeInput(form.due_at), reason: form.reason })
    } else if (mode === 'cancel') {
      cancel.mutate({ taskId: task.task_id, reason: form.reason })
    } else {
      escalate.mutate({ taskId: task.task_id, reason: form.reason })
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
        <p className="font-medium">{task.subject}</p>
        <p className="text-xs text-muted-foreground">
          Due {formatDateTime(task.due_at)}
          {task.is_rescheduled && ` · originally ${formatDateTime(task.original_due_at)}`}
        </p>
      </div>
      {mode === 'complete' && (
        <>
          <Field label="Outcome" htmlFor="outcome" required error={errors.outcome}>
            <NativeSelect id="outcome" value={form.outcome} onChange={set('outcome')} invalid={!!errors.outcome}>
              <option value="">Select outcome…</option>
              {lookups?.task_outcomes.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </NativeSelect>
          </Field>
          {form.outcome === 'Other' && (
            <Field label="Describe the outcome" htmlFor="other" required>
              <Input id="other" value={form.other} onChange={set('other')} />
            </Field>
          )}
          <Field label="Notes" htmlFor="notes">
            <CharCounterTextarea id="notes" maxLength={500} value={form.notes} onChange={set('notes')} />
          </Field>
        </>
      )}
      {mode === 'reschedule' && (
        <Field label="New due date" htmlFor="due_at" required error={errors.due_at} help="The original deadline is kept in the history.">
          <DateTimePicker id="due_at" value={form.due_at} onChange={(v) => setForm((f) => ({ ...f, due_at: v }))} invalid={!!errors.due_at} />
        </Field>
      )}
      {mode !== 'complete' && (
        <Field label={mode === 'escalate' ? 'Why does this need escalation?' : 'Reason'} htmlFor="reason" required error={errors.reason}>
          <CharCounterTextarea id="reason" maxLength={250} value={form.reason} onChange={set('reason')} aria-invalid={!!errors.reason} />
        </Field>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Close
        </Button>
        <Button type="submit" disabled={pending} variant={mode === 'cancel' ? 'destructive' : 'default'}>
          {pending && <Loader2 className="animate-spin" />} {COPY[mode].button}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function TaskActionDialog({ task, mode, open, onOpenChange, onPromptNextAction }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode ? COPY[mode].title : ''}</DialogTitle>
          <DialogDescription className="sr-only">Update the follow-up task.</DialogDescription>
        </DialogHeader>
        {open && task && mode && <ActionForm task={task} mode={mode} onDone={() => onOpenChange(false)} onPromptNextAction={onPromptNextAction} />}
      </DialogContent>
    </Dialog>
  )
}
