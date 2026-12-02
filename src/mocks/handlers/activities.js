import { torontoDateKey } from '@/lib/business-time'
import {
  COMMUNICATION_TYPES,
  OPEN_TASK_STATUSES,
  PRIORITIES,
  STAGE_BY_ID,
  TASK_CATEGORIES,
  TWO_WAY_OUTCOMES,
} from '@/lib/constants'
import { getDb, nextId, nowIso } from '../db'
import { fail, json, paginate, readBody, requireUser, route, validationError } from '../http'
import {
  addActivity,
  addAudit,
  createTask,
  fullName,
  isOpenTask,
  notify,
  userById,
  userRef,
  visibleLeads,
} from '../services'
import { findLeadFor } from './leads'

function serializeTask(task, lead, nowMs = Date.parse(nowIso())) {
  return {
    ...task,
    assignee: userRef(task.assigned_to),
    creator: userRef(task.created_by),
    is_open: isOpenTask(task),
    is_overdue: isOpenTask(task) && Date.parse(task.due_at) < nowMs,
    is_rescheduled: task.original_due_at !== task.due_at,
    lead: lead
      ? {
          lead_id: lead.lead_id,
          lead_number: lead.lead_number,
          full_name: fullName(lead),
          program_id: lead.program_id,
          stage: STAGE_BY_ID[lead.current_stage_id],
        }
      : undefined,
  }
}

function findTaskFor(user, id) {
  const task = getDb().follow_up_tasks.find((t) => t.task_id === Number(id))
  if (!task) fail(404, 'Task not found.')
  const lead = findLeadFor(user, task.lead_id)
  return { task, lead }
}

function validateAssignee(user, assignedTo) {
  const target = userById(Number(assignedTo))
  if (!target || !target.is_active || !['TVI_TEAM', 'TVI_TEAM_MANAGER'].includes(target.role)) {
    return 'Select an eligible staff member.'
  }
  if (user.role === 'TVI_TEAM' && target.user_id !== user.user_id) return 'You can only assign follow-ups to yourself.'
  return null
}

function validateTaskInput(user, body, { requireDue = true } = {}) {
  const errors = {}
  if (!body.subject?.trim()) errors.subject = 'Subject is required.'
  else if (body.subject.length > 255) errors.subject = 'Subject must be 255 characters or fewer.'
  if (body.category && !TASK_CATEGORIES.includes(body.category)) errors.category = 'Select an approved category.'
  if (body.priority && !PRIORITIES.includes(body.priority)) errors.priority = 'Select a valid priority.'
  if (requireDue && !body.due_at) errors.due_at = 'Due date is required.'
  if (body.start_at && body.due_at && Date.parse(body.due_at) < Date.parse(body.start_at)) {
    errors.due_at = 'Due date must not be before the start date.'
  }
  if (body.assigned_to) {
    const assigneeError = validateAssignee(user, body.assigned_to)
    if (assigneeError) errors.assigned_to = assigneeError
  }
  if (body.description && body.description.length > 250) errors.description = 'Notes must be 250 characters or fewer.'
  return errors
}

export const activityHandlers = [
  /* ------------------------------------------------------------ tasks */
  route.get('/tasks', ({ request }) => {
    const user = requireUser(request, 'leads.view')
    const url = new URL(request.url)
    const p = url.searchParams
    const nowAt = nowIso()
    const nowMs = Date.parse(nowAt)
    const today = torontoDateKey(nowAt)
    const leads = new Map(visibleLeads(user).map((l) => [l.lead_id, l]))
    const scope = p.get('scope') ?? (user.role === 'TVI_TEAM' ? 'mine' : 'team')
    let rows = getDb().follow_up_tasks.filter((t) => leads.has(t.lead_id))
    if (scope === 'mine') rows = rows.filter((t) => t.assigned_to === user.user_id)
    switch (p.get('when')) {
      case 'today':
        rows = rows.filter((t) => torontoDateKey(t.due_at) === today && (isOpenTask(t) || torontoDateKey(t.completed_at ?? t.due_at) === today))
        break
      case 'overdue':
        rows = rows.filter((t) => isOpenTask(t) && Date.parse(t.due_at) < nowMs)
        break
      case 'open':
        rows = rows.filter(isOpenTask)
        break
      case 'completed':
        rows = rows.filter((t) => t.status === 'Completed')
        break
      default:
        break
    }
    rows.sort((a, b) => {
      const openDiff = Number(isOpenTask(b)) - Number(isOpenTask(a))
      return openDiff || a.due_at.localeCompare(b.due_at)
    })
    return paginate(rows.map((t) => serializeTask(t, leads.get(t.lead_id), nowMs)), url, Number(p.get('per_page') ?? 20))
  }),

  route.get('/leads/:id/tasks', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const lead = findLeadFor(user, params.id)
    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const category = url.searchParams.get('category')
    const nowMs = Date.parse(nowIso())
    let rows = getDb().follow_up_tasks.filter((t) => t.lead_id === lead.lead_id)
    if (status === 'open') rows = rows.filter(isOpenTask)
    else if (status === 'overdue') rows = rows.filter((t) => isOpenTask(t) && Date.parse(t.due_at) < nowMs)
    else if (status === 'completed') rows = rows.filter((t) => t.status === 'Completed')
    else if (status === 'cancelled') rows = rows.filter((t) => t.status === 'Cancelled')
    if (category) rows = rows.filter((t) => t.category === category)
    rows.sort((a, b) => Number(isOpenTask(b)) - Number(isOpenTask(a)) || b.due_at.localeCompare(a.due_at))
    return { data: rows.map((t) => serializeTask(t, null, nowMs)) }
  }),

  route.post('/leads/:id/tasks', async ({ request, params }) => {
    const user = requireUser(request, 'tasks.manage')
    const lead = findLeadFor(user, params.id)
    const body = await readBody(request)
    const errors = validateTaskInput(user, body)
    if (Object.keys(errors).length) validationError(errors)
    const task = createTask(
      lead,
      {
        subject: body.subject.trim(),
        description: body.description?.trim() || null,
        category: body.category ?? 'Call',
        priority: body.priority ?? 'Normal',
        due_at: body.due_at,
        start_at: body.start_at ?? nowIso(),
        assigned_to: Number(body.assigned_to ?? lead.assigned_to),
      },
      user.user_id,
    )
    if (task.assigned_to !== user.user_id) {
      notify(task.assigned_to, 'Follow-up assigned', `${task.subject} – ${fullName(lead)}`, `/leads/${lead.lead_id}/follow-ups`)
    }
    return json(serializeTask(task), 201)
  }),

  route.put('/tasks/:id', async ({ request, params }) => {
    const user = requireUser(request, 'tasks.manage')
    const { task, lead } = findTaskFor(user, params.id)
    if (!isOpenTask(task)) fail(422, 'Completed or cancelled tasks cannot be edited.')
    const body = await readBody(request)
    const errors = validateTaskInput(user, { ...task, ...body, due_at: task.due_at }, { requireDue: false })
    if (Object.keys(errors).length) validationError(errors)
    const fields = ['subject', 'description', 'category', 'priority', 'assigned_to', 'status']
    const changes = {}
    for (const field of fields) {
      if (body[field] === undefined) continue
      const value = field === 'assigned_to' ? Number(body[field]) : body[field]
      if (value !== task[field]) changes[field] = { from: task[field], to: value }
      task[field] = value
    }
    if (body.status && !OPEN_TASK_STATUSES.includes(body.status)) validationError({ status: 'Use Complete or Cancel to close a task.' })
    task.updated_at = nowIso()
    if (Object.keys(changes).length) {
      addActivity(lead.lead_id, 'task_updated', `Task updated: ${task.subject}`, { by: user.user_id, related: { type: 'task', id: task.task_id } })
    }
    if (changes.assigned_to) notify(task.assigned_to, 'Follow-up assigned', `${task.subject} – ${fullName(lead)}`, `/leads/${lead.lead_id}/follow-ups`)
    return serializeTask(task)
  }),

  route.post('/tasks/:id/reschedule', async ({ request, params }) => {
    const user = requireUser(request, 'tasks.manage')
    const { task, lead } = findTaskFor(user, params.id)
    if (!isOpenTask(task)) fail(422, 'Only open tasks can be rescheduled.')
    const { due_at, reason = '' } = await readBody(request)
    const errors = {}
    if (!due_at) errors.due_at = 'Select the new due date.'
    else if (due_at === task.due_at) errors.due_at = 'Pick a different date and time.'
    if (!reason.trim()) errors.reason = 'A reschedule reason is required.'
    if (Object.keys(errors).length) validationError(errors)
    const previous = task.due_at
    task.due_at = due_at
    task.reschedule_reason = reason.trim()
    task.updated_at = nowIso()
    addActivity(lead.lead_id, 'task_rescheduled', `Task rescheduled: ${task.subject}`, {
      by: user.user_id,
      details: `${reason.trim()} (was due ${previous})`,
      related: { type: 'task', id: task.task_id },
    })
    return serializeTask(task)
  }),

  route.post('/tasks/:id/complete', async ({ request, params }) => {
    const user = requireUser(request, 'tasks.manage')
    const { task, lead } = findTaskFor(user, params.id)
    if (!isOpenTask(task)) fail(422, 'This task is already closed.')
    const { outcome = '', notes = '' } = await readBody(request)
    if (!outcome.trim()) validationError({ outcome: 'Select or enter the outcome of this follow-up.' })
    const ts = nowIso()
    task.status = 'Completed'
    task.completion_outcome = outcome.trim()
    task.completed_at = ts
    task.completed_by = user.user_id
    task.updated_at = ts
    if (notes.trim()) task.description = [task.description, notes.trim()].filter(Boolean).join('\n')
    addActivity(lead.lead_id, 'task_completed', `Task completed: ${task.subject}`, {
      by: user.user_id,
      details: outcome.trim(),
      related: { type: 'task', id: task.task_id },
    })
    const hasNext = getDb().follow_up_tasks.some((t) => t.lead_id === lead.lead_id && isOpenTask(t) && Date.parse(t.due_at) >= Date.parse(ts))
    const stage = STAGE_BY_ID[lead.current_stage_id].stage_code
    const active = !['ENROLLED', 'STARTED_PROGRAM', 'LOST', 'INACTIVE', 'DEFERRED'].includes(stage)
    return { task: serializeTask(task), prompt_next_action: active && !hasNext, lead_id: lead.lead_id }
  }),

  /** Undo a completion: the task returns to its previous open state. */
  route.post('/tasks/:id/reopen', ({ request, params }) => {
    const user = requireUser(request, 'tasks.manage')
    const { task, lead } = findTaskFor(user, params.id)
    if (task.status !== 'Completed') fail(422, 'Only completed tasks can be reopened.')
    task.status = 'Assigned'
    task.completion_outcome = null
    task.completed_at = null
    task.completed_by = null
    task.updated_at = nowIso()
    addActivity(lead.lead_id, 'task_updated', `Task reopened: ${task.subject}`, { by: user.user_id, related: { type: 'task', id: task.task_id } })
    return serializeTask(task)
  }),

  route.post('/tasks/:id/cancel', async ({ request, params }) => {
    const user = requireUser(request, 'tasks.manage')
    const { task, lead } = findTaskFor(user, params.id)
    if (!isOpenTask(task)) fail(422, 'This task is already closed.')
    const { reason = '' } = await readBody(request)
    if (!reason.trim()) validationError({ reason: 'A cancellation reason is required.' })
    task.status = 'Cancelled'
    task.updated_at = nowIso()
    task.completion_outcome = `Cancelled: ${reason.trim()}`
    addActivity(lead.lead_id, 'task_cancelled', `Task cancelled: ${task.subject}`, { by: user.user_id, details: reason.trim() })
    return serializeTask(task)
  }),

  route.post('/tasks/:id/escalate', async ({ request, params }) => {
    const user = requireUser(request, 'actions.escalate')
    const { task, lead } = findTaskFor(user, params.id)
    const { reason = '' } = await readBody(request)
    if (!reason.trim()) validationError({ reason: 'Explain why this needs escalation.' })
    task.escalated_at = nowIso()
    task.priority = task.priority === 'Critical' ? 'Critical' : 'High'
    addActivity(lead.lead_id, 'escalated', `Escalated to manager: ${task.subject}`, { by: user.user_id, details: reason.trim() })
    notify(getDb().settings.team_manager_id, 'Escalation from counsellor', `${user.name}: ${task.subject} – ${fullName(lead)}. ${reason.trim()}`, `/leads/${lead.lead_id}/follow-ups`, null, 'urgent')
    return serializeTask(task)
  }),

  /* --------------------------------------------------- communications */
  route.get('/leads/:id/communications', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const lead = findLeadFor(user, params.id)
    return {
      data: getDb()
        .lead_communications.filter((c) => c.lead_id === lead.lead_id)
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
        .map((c) => ({ ...c, performer: userRef(c.performed_by) })),
    }
  }),

  route.post('/leads/:id/communications', async ({ request, params }) => {
    const user = requireUser(request, 'communications.log')
    const lead = findLeadFor(user, params.id)
    const body = await readBody(request)
    const errors = {}
    if (!COMMUNICATION_TYPES.includes(body.communication_type)) errors.communication_type = 'Select the communication type.'
    if (!['Inbound', 'Outbound'].includes(body.direction)) errors.direction = 'Select the direction.'
    if (!body.communication_outcome) errors.communication_outcome = 'Select the outcome.'
    if (body.occurred_at && Date.parse(body.occurred_at) > Date.parse(nowIso()) + 60_000) errors.occurred_at = 'The interaction cannot be in the future.'
    if (Object.keys(errors).length) validationError(errors)
    const ts = nowIso()
    const occurredAt = body.occurred_at ?? ts
    const row = {
      communication_id: nextId('lead_communications'),
      lead_id: lead.lead_id,
      communication_type: body.communication_type,
      direction: body.direction,
      sender_reference: body.direction === 'Outbound' ? user.name : fullName(lead),
      recipient_reference: body.direction === 'Outbound' ? fullName(lead) : user.name,
      subject: body.subject?.trim() || null,
      message_content: body.message_content?.trim() || null,
      status: 'Logged',
      communication_outcome: body.communication_outcome,
      task_id: body.task_id ? Number(body.task_id) : null,
      recording_method: 'Manual',
      provider_message_id: null,
      created_at: ts,
      performed_by: user.user_id,
      occurred_at: occurredAt,
    }
    getDb().lead_communications.push(row)
    if (!lead.last_contact_at || occurredAt > lead.last_contact_at) lead.last_contact_at = occurredAt
    if (body.opted_out) {
      lead.opted_out = true
      lead.email_opt_in = false
      lead.phone_opt_in = false
      addAudit('lead', lead.lead_id, 'opted_out', { by: user.user_id })
    }
    lead.updated_at = ts
    const twoWay = body.direction === 'Inbound' || TWO_WAY_OUTCOMES.includes(body.communication_outcome)
    addActivity(
      lead.lead_id,
      'communication_logged',
      `${body.communication_type} ${body.direction.toLowerCase()} – ${body.communication_outcome}${row.subject ? `: ${row.subject}` : ''}`,
      { by: user.user_id, details: row.message_content, related: { type: 'communication', id: row.communication_id } },
    )
    const hasNext = getDb().follow_up_tasks.some((t) => t.lead_id === lead.lead_id && isOpenTask(t) && Date.parse(t.due_at) >= Date.parse(ts))
    return json({ communication: row, two_way: twoWay, prompt_next_action: !hasNext }, 201)
  }),

  /* ------------------------------------------------------------ notes */
  route.get('/leads/:id/notes', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const lead = findLeadFor(user, params.id)
    return {
      data: getDb()
        .lead_notes.filter((n) => n.lead_id === lead.lead_id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((n) => ({ ...n, author: userRef(n.created_by) })),
    }
  }),

  route.post('/leads/:id/notes', async ({ request, params }) => {
    const user = requireUser(request, 'communications.log')
    const lead = findLeadFor(user, params.id)
    const { note_content = '' } = await readBody(request)
    if (!note_content.trim()) validationError({ note_content: 'Write a note first.' })
    if (note_content.length > 1000) validationError({ note_content: 'Notes must be 1,000 characters or fewer.' })
    const ts = nowIso()
    const row = { note_id: nextId('lead_notes'), lead_id: lead.lead_id, note_content: note_content.trim(), created_by: user.user_id, created_at: ts, updated_at: ts }
    getDb().lead_notes.push(row)
    addActivity(lead.lead_id, 'note_added', 'Note added', { by: user.user_id, details: row.note_content })
    return json({ ...row, author: userRef(user.user_id) }, 201)
  }),

  /* --------------------------------------------------------- activity */
  route.get('/leads/:id/activity', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const lead = findLeadFor(user, params.id)
    const url = new URL(request.url)
    const rows = getDb()
      .lead_activity_history.filter((a) => a.lead_id === lead.lead_id)
      .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.activity_id - a.activity_id)
      .map((a) => ({ ...a, performer: userRef(a.performed_by) }))
    return paginate(rows, url, Number(url.searchParams.get('per_page') ?? 50))
  }),
]
