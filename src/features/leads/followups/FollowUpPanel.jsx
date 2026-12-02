import { useState } from 'react'
import { CalendarPlus, Info, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDateTime, fromDateTimeInput } from '@/lib/format'
import { useLookups } from '@/lib/query'
import { useCreateTask, useUpdateTask } from '../api'
import { DateTimePicker } from '@/components/common/DatePicker'

function PanelForm({ lead, task, prompt, onDone }) {
  const { user } = useAuth()
  const { data: lookups } = useLookups()
  const isEdit = !!task
  const [form, setForm] = useState({
    subject: task?.subject ?? '',
    category: task?.category ?? 'Call',
    due_at: '',
    assigned_to: String(task?.assigned_to ?? (lead.is_unassigned ? user.user_id : lead.assigned_to)),
    priority: task?.priority ?? 'Normal',
    description: task?.description ?? '',
  })
  const [errors, setErrors] = useState({})
  const options = {
    success: isEdit ? 'Follow-up updated' : 'Follow-up added',
    onSuccess: onDone,
    onError: (error) => (error.status === 422 ? setErrors(error.errors) : toast.error(error.message)),
  }
  const create = useCreateTask(options)
  const update = useUpdateTask(options)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  // Team members can only assign follow-ups to themselves.
  const staff = (lookups?.staff ?? []).filter((s) => user.role !== 'TVI_TEAM' || s.user_id === user.user_id)

  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (!form.subject.trim()) next.subject = 'Subject is required.'
    if (!isEdit && !form.due_at) next.due_at = 'Due date is required.'
    setErrors(next)
    if (Object.keys(next).length) return
    const body = { ...form, assigned_to: Number(form.assigned_to) }
    if (isEdit) {
      delete body.due_at
      update.mutate({ taskId: task.task_id, ...body })
    } else create.mutate({ leadId: lead.lead_id, ...body, due_at: fromDateTimeInput(form.due_at) })
  }
  const pending = create.isPending || update.isPending

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <div className="grid flex-1 content-start gap-4 overflow-y-auto px-4">
        {prompt && (
          <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <Info className="mt-0.5 size-3.5 shrink-0" /> {lead.first_name} has no upcoming follow-up. Schedule the next action so the lead is not lost.
          </div>
        )}
        <Field label="Subject" htmlFor="fu_subject" required error={errors.subject}>
          <Input id="fu_subject" value={form.subject} onChange={set('subject')} placeholder="e.g. Follow up re: required documents" aria-invalid={!!errors.subject} />
        </Field>
        <Field label="Type" htmlFor="fu_category" required error={errors.category}>
          <NativeSelect id="fu_category" value={form.category} onChange={set('category')}>
            {lookups?.task_categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        </Field>
        {isEdit ? (
          <Field label="Due Date" help="Use Reschedule to change the due date – a reason is required.">
            <div className="flex h-8 items-center rounded-lg border bg-muted/50 px-2.5 text-sm">{formatDateTime(task.due_at)}</div>
          </Field>
        ) : (
          <Field label="Due Date" htmlFor="fu_due" required error={errors.due_at} help="Toronto time.">
            <DateTimePicker id="fu_due" value={form.due_at} onChange={(v) => setForm((f) => ({ ...f, due_at: v }))} invalid={!!errors.due_at} />
          </Field>
        )}
        <Field label="Assigned To" htmlFor="fu_assigned" required error={errors.assigned_to}>
          <NativeSelect id="fu_assigned" value={form.assigned_to} onChange={set('assigned_to')} disabled={staff.length <= 1}>
            {staff.map((s) => (
              <option key={s.user_id} value={s.user_id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Priority" htmlFor="fu_priority">
          <NativeSelect id="fu_priority" value={form.priority} onChange={set('priority')}>
            {lookups?.priorities.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Description / Notes" htmlFor="fu_description" error={errors.description}>
          <CharCounterTextarea id="fu_description" maxLength={250} value={form.description} onChange={set('description')} placeholder="Call the lead to confirm submitted documents and next steps." />
        </Field>
      </div>
      <SheetFooter className="flex-row justify-end border-t">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Save
        </Button>
      </SheetFooter>
    </form>
  )
}

/** Right-hand panel to add or edit a lead follow-up (mock p26). */
export function FollowUpPanel({ lead, task, prompt = false, open, onOpenChange }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle className="flex items-center gap-2">
            <CalendarPlus className="size-5 text-ink-500" aria-hidden /> {task ? 'Edit follow-up' : 'New follow-up'}
          </SheetTitle>
          <SheetDescription>{lead?.full_name}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden pt-4">
          {open && lead && <PanelForm key={task?.task_id ?? 'new'} lead={lead} task={task} prompt={prompt} onDone={() => onOpenChange(false)} />}
        </div>
      </SheetContent>
    </Sheet>
  )
}
