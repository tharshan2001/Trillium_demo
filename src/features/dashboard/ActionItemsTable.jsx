import { useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PriorityBadge, StatusPill } from '@/components/common/badges'
import { CharCounterTextarea } from '@/components/common/form'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAddNote } from '@/features/leads/api'
import { ReassignDialog } from '@/features/leads/assignment/ReassignDialog'
import { FollowUpPanel } from '@/features/leads/followups/FollowUpPanel'
import { TaskActionDialog } from '@/features/leads/followups/TaskActionDialog'
import { formatDue } from '@/lib/format'
import { useClock, useLookups } from '@/lib/query'
import { cn } from '@/lib/utils'

function NoteDialog({ item, onOpenChange }) {
  const [text, setText] = useState('')
  const add = useAddNote({ success: 'Note added', onSuccess: () => onOpenChange(false) })
  return (
    <Dialog open={!!item} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add note</DialogTitle>
          <DialogDescription>{item?.applicant}</DialogDescription>
        </DialogHeader>
        <CharCounterTextarea aria-label="Note" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!text.trim() || add.isPending} onClick={() => add.mutate({ leadId: item.lead_id, note_content: text })}>
            Save note
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** SRS §3.2 item 11 – applicants requiring attention, with their follow-up actions. */
export function ActionItemsTable({ items, compact = false }) {
  const navigate = useNavigate()
  const { can } = useAuth()
  const { now } = useClock()
  const { data: lookups } = useLookups()
  const [dialog, setDialog] = useState({ type: null, item: null, mode: null })
  const close = () => setDialog({ type: null, item: null, mode: null })

  const leadShape = (item) => ({
    lead_id: item.lead_id,
    lead_number: item.lead_number,
    full_name: item.applicant,
    first_name: item.applicant.split(' ')[0],
    program: lookups?.programs.find((p) => p.program_id === item.program_id),
    assignee: item.assignee,
    assigned_to: item.assignee?.user_id,
    is_unassigned: item.assignee?.user_id === lookups?.team_manager_id,
  })
  const taskShape = (item) => ({ task_id: item.task_id, subject: item.action_required, due_at: item.due_at })
  const program = (id) => lookups?.programs.find((p) => p.program_id === id)?.name

  return (
    <>
      <Table>
        <TableHeader className="[&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground">
          <TableRow>
            <TableHead>Applicant</TableHead>
            <TableHead>Program</TableHead>
            <TableHead>Action Required</TableHead>
            {!compact && <TableHead>Priority</TableHead>}
            {!compact && <TableHead>Assigned</TableHead>}
            <TableHead>Due</TableHead>
            {!compact && <TableHead>Status</TableHead>}
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const overdue = item.status === 'Overdue' || item.status === 'Escalated'
            return (
              <TableRow key={item.key} className="text-[13px]">
                <TableCell className="font-medium">
                  <Link to={`/leads/${item.lead_id}`} className="hover:underline">
                    {item.applicant}
                  </Link>
                </TableCell>
                <TableCell>{program(item.program_id)}</TableCell>
                <TableCell className="max-w-64">{item.action_required}</TableCell>
                {!compact && (
                  <TableCell>
                    <PriorityBadge priority={item.priority} />
                  </TableCell>
                )}
                {!compact && <TableCell>{item.assignee?.short_name}</TableCell>}
                <TableCell className={cn('tabular whitespace-nowrap', overdue ? 'font-medium text-brand-600' : 'text-muted-foreground')}>
                  {item.due_at ? formatDue(item.due_at, now) : '—'}
                </TableCell>
                {!compact && (
                  <TableCell>
                    <StatusPill status={item.status} />
                  </TableCell>
                )}
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Actions">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem onSelect={() => navigate(`/leads/${item.lead_id}`)}>Open</DropdownMenuItem>
                      {item.task_id && can('tasks.manage') && (
                        <>
                          <DropdownMenuItem onSelect={() => setDialog({ type: 'task', item, mode: 'complete' })}>Complete</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setDialog({ type: 'task', item, mode: 'reschedule' })}>Change due date</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setDialog({ type: 'task', item, mode: 'escalate' })}>Escalate</DropdownMenuItem>
                        </>
                      )}
                      {!item.task_id && can('tasks.manage') && (
                        <DropdownMenuItem onSelect={() => setDialog({ type: 'followup', item })}>Create follow-up</DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      {can('communications.log') && <DropdownMenuItem onSelect={() => setDialog({ type: 'note', item })}>Add note</DropdownMenuItem>}
                      {can('leads.assign') && <DropdownMenuItem onSelect={() => setDialog({ type: 'reassign', item })}>Assign / reassign</DropdownMenuItem>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <TaskActionDialog task={dialog.type === 'task' ? taskShape(dialog.item) : null} mode={dialog.mode} open={dialog.type === 'task'} onOpenChange={(o) => !o && close()} />
      <ReassignDialog lead={dialog.type === 'reassign' ? leadShape(dialog.item) : null} open={dialog.type === 'reassign'} onOpenChange={(o) => !o && close()} />
      <FollowUpPanel lead={dialog.type === 'followup' ? leadShape(dialog.item) : null} open={dialog.type === 'followup'} onOpenChange={(o) => !o && close()} />
      {dialog.type === 'note' && <NoteDialog item={dialog.item} onOpenChange={(o) => !o && close()} />}
    </>
  )
}
