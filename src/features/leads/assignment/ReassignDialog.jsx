import { useState } from 'react'
import { Loader2, User, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { useLookups } from '@/lib/query'
import { useReassignLead } from '../api'

function ReassignForm({ lead, onDone }) {
  const { data: lookups } = useLookups()
  const [assignedTo, setAssignedTo] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({})
  const reassign = useReassignLead({
    success: (data) => `${data.full_name} reassigned to ${data.assignee.name}`,
    onSuccess: onDone,
    onError: (error) => (error.status === 422 ? setErrors(error.errors) : toast.error(error.message)),
  })
  const staff = (lookups?.staff ?? []).filter((s) => s.user_id !== lead.assigned_to)

  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (!assignedTo) next.assigned_to = 'Select the staff member to assign.'
    if (!reason.trim()) next.reason = 'A reassignment reason is required.'
    setErrors(next)
    if (Object.keys(next).length) return
    reassign.mutate({ leadId: lead.lead_id, assigned_to: Number(assignedTo), reason })
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="flex items-center gap-3 rounded-lg bg-ink-50 p-3">
        <User className="size-5 text-ink-500" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{lead.full_name}</p>
          <p className="text-xs text-muted-foreground">Lead ID: {lead.lead_number}</p>
        </div>
        <div className="border-l border-ink-200 pl-3 text-xs">
          <p className="text-muted-foreground">Program Interest</p>
          <p className="font-medium">{lead.program?.name}</p>
        </div>
      </div>
      <Field label="Current Assigned Staff">
        <div className="flex h-8 items-center gap-2 rounded-lg border bg-muted/60 px-2.5 text-sm">
          <User className="size-4 text-muted-foreground" /> {lead.assignee?.name}
          {lead.is_unassigned && <span className="text-xs text-muted-foreground">(awaiting assignment)</span>}
        </div>
      </Field>
      <Field label="Assign To" htmlFor="assign_to" required error={errors.assigned_to}>
        <NativeSelect id="assign_to" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} invalid={!!errors.assigned_to}>
          <option value="">Select staff member…</option>
          {staff.map((s) => (
            <option key={s.user_id} value={s.user_id}>
              {s.name}
              {s.role === 'TVI_TEAM_MANAGER' ? ' (Team Manager)' : ''}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Reassignment Reason" htmlFor="reason" required error={errors.reason}>
        <CharCounterTextarea
          id="reason"
          maxLength={250}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Staff workload rebalancing and follow-up continuity."
          aria-invalid={!!errors.reason}
        />
      </Field>
      <p className="text-xs text-muted-foreground">Open follow-ups move to the new staff member. Their deadlines and history are kept.</p>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={reassign.isPending}>
          {reassign.isPending && <Loader2 className="animate-spin" />} Reassign
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ReassignDialog({ lead, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-5 text-ink-500" aria-hidden /> Reassign lead
          </DialogTitle>
          <DialogDescription className="sr-only">Assign this lead to another TVI Team member.</DialogDescription>
        </DialogHeader>
        {lead && open && <ReassignForm lead={lead} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
