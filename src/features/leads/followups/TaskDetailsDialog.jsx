import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PriorityBadge, StatusPill } from '@/components/common/badges'
import { DetailRow } from '@/components/common/layout'
import { formatDateTime } from '@/lib/format'

/** Read-only view of one follow-up. */
export function TaskDetailsDialog({ task, onClose }) {
  return (
    <Dialog open={!!task} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{task?.subject}</DialogTitle>
          <DialogDescription>Follow-up details</DialogDescription>
        </DialogHeader>
        {task && (
          <dl className="grid gap-2">
            <DetailRow label="Status">
              <StatusPill status={task.is_overdue ? 'Overdue' : task.status} />
            </DetailRow>
            <DetailRow label="Type">{task.category}</DetailRow>
            <DetailRow label="Priority">
              <PriorityBadge priority={task.priority} />
            </DetailRow>
            <DetailRow label="Due">{formatDateTime(task.due_at)}</DetailRow>
            <DetailRow label="Assigned To">{task.assignee?.name}</DetailRow>
            <DetailRow label="Description">{task.description || '—'}</DetailRow>
            {task.completed_at && <DetailRow label="Completed">{formatDateTime(task.completed_at)}</DetailRow>}
            {task.completion_outcome && <DetailRow label="Outcome">{task.completion_outcome}</DetailRow>}
            {task.reschedule_reason && <DetailRow label="Reschedule reason">{task.reschedule_reason}</DetailRow>}
          </dl>
        )}
      </DialogContent>
    </Dialog>
  )
}
