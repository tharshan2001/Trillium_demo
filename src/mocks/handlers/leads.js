import { STAGE_BY_CODE, STAGE_BY_ID, STAGES } from '@/lib/constants'
import { can } from '@/lib/permissions'
import { getDb, nextId, nowIso } from '../db'
import { fail, json, paginate, readBody, requireUser, route, validationError } from '../http'
import {
  addActivity,
  addAudit,
  buildTaskIndex,
  canSeeLead,
  findDuplicates,
  fullName,
  notify,
  serializeApplication,
  serializeLead,
  userById,
  userRef,
  validateLeadInput,
  visibleLeads,
  applicationForLead,
  documentChecklist,
} from '../services'
import { applyStageMove, checkStageMove } from '../stage-rules'

const EDITABLE_FIELDS = [
  'first_name',
  'last_name',
  'phone_number',
  'email',
  'preferred_contact_method',
  'program_id',
  'lead_source_id',
  'preferred_start_date',
  'consent_status',
  'residential_status',
  'priority',
  'notes',
  'estimated_tuition_value',
  'email_opt_in',
  'phone_opt_in',
]
const NUMERIC_FIELDS = ['program_id', 'lead_source_id', 'estimated_tuition_value']

function pickLeadInput(body) {
  const out = {}
  for (const field of EDITABLE_FIELDS) {
    if (body[field] === undefined) continue
    let value = body[field]
    if (typeof value === 'string') value = value.trim()
    if (NUMERIC_FIELDS.includes(field)) value = value === '' || value === null ? null : Number(value)
    if (value === '') value = null
    out[field] = value
  }
  return out
}

export function findLeadFor(user, id) {
  const lead = getDb().leads.find((l) => l.lead_id === Number(id))
  if (!lead) fail(404, 'Lead not found.')
  if (!canSeeLead(user, lead)) fail(403, 'This lead is not assigned to you.')
  return lead
}

function leadMatchesSearch(lead, term) {
  if (!term) return true
  const t = term.toLowerCase()
  const digits = t.replace(/\D/g, '')
  return (
    lead.lead_number.toLowerCase().includes(t) ||
    fullName(lead).toLowerCase().includes(t) ||
    lead.email.toLowerCase().includes(t) ||
    (digits.length >= 3 && lead.phone_number.replace(/\D/g, '').includes(digits))
  )
}

export function filterLeads(user, url) {
  const p = url.searchParams
  const nowAt = nowIso()
  const taskIndex = buildTaskIndex()
  const scope = p.get('scope')
  let leads = visibleLeads(user)
  if (scope === 'mine') leads = leads.filter((l) => l.assigned_to === user.user_id)

  let rows = leads
    .filter((l) => leadMatchesSearch(l, p.get('search')))
    .filter((l) => !p.get('program_id') || l.program_id === Number(p.get('program_id')))
    .filter((l) => !p.get('lead_source_id') || l.lead_source_id === Number(p.get('lead_source_id')))
    .filter((l) => !p.get('stage_id') || l.current_stage_id === Number(p.get('stage_id')))
    .filter((l) => !p.get('assigned_to') || l.assigned_to === Number(p.get('assigned_to')))
    .map((l) => serializeLead(l, { now: nowAt, taskIndex }))

  switch (p.get('flag')) {
    case 'active':
      rows = rows.filter((r) => r.is_active)
      break
    case 'follow_up_due_today':
      rows = rows.filter((r) => r.due_today_count > 0)
      break
    case 'overdue':
      rows = rows.filter((r) => r.overdue_task_count > 0)
      break
    case 'follow_up_required':
      rows = rows.filter((r) => r.follow_up_required)
      break
    case 'unassigned':
      rows = rows.filter((r) => r.is_unassigned)
      break
    case 'needs_next_action':
      rows = rows.filter((r) => r.needs_next_action)
      break
    case 'new':
      rows = rows.filter((r) => r.stage.stage_code === 'NEW_LEAD')
      break
    default:
      break
  }

  const sort = p.get('sort') ?? 'created_at'
  const dir = p.get('dir') === 'asc' ? 1 : -1
  const key = {
    name: (r) => r.full_name.toLowerCase(),
    created_at: (r) => r.created_at,
    last_contact_at: (r) => r.last_contact_at ?? '',
    days_in_stage: (r) => r.days_in_stage,
    stage: (r) => STAGE_BY_ID[r.current_stage_id].display_order,
    assigned_to: (r) => r.assignee?.name ?? '',
    lead_number: (r) => r.lead_number,
  }[sort] ?? ((r) => r.created_at)
  rows.sort((a, b) => (key(a) > key(b) ? dir : key(a) < key(b) ? -dir : 0))
  return rows
}

function insertLead(input, { createdBy, externalSource = null, assignTo = null }) {
  const db = getDb()
  const ts = nowIso()
  const managerId = db.settings.team_manager_id
  const leadId = nextId('leads')
  const lead = {
    lead_id: leadId,
    lead_number: `LD-${String(100 + leadId * 3 + 51).padStart(6, '0')}`,
    first_name: input.first_name,
    last_name: input.last_name,
    phone_number: input.phone_number,
    email: input.email,
    preferred_contact_method: input.preferred_contact_method,
    program_id: input.program_id,
    lead_source_id: input.lead_source_id,
    preferred_start_date: input.preferred_start_date ?? null,
    current_stage_id: STAGE_BY_CODE.NEW_LEAD.stage_id,
    assigned_to: managerId,
    consent_status: input.consent_status ?? 'Not Recorded',
    residential_status: input.residential_status ?? null,
    priority: input.priority ?? 'Normal',
    last_contact_at: null,
    notes: input.notes ?? null,
    estimated_tuition_value: input.estimated_tuition_value ?? null,
    conversion_status: 'Not Converted',
    email_opt_in: input.email_opt_in ?? true,
    phone_opt_in: input.phone_opt_in ?? true,
    opted_out: false,
    external_source: externalSource,
    lost_reason_id: null,
    lost_reason_details: null,
    closed_by: null,
    closed_at: null,
    deferral_reason: null,
    revised_intake_date: null,
    inactivity_reason: null,
    review_date: null,
    stage_entered_at: ts,
    created_by: createdBy,
    updated_by: null,
    created_at: ts,
    updated_at: ts,
  }
  db.leads.push(lead)
  db.lead_status_history.push({
    history_id: nextId('lead_status_history'),
    lead_id: leadId,
    from_stage_id: null,
    to_stage_id: lead.current_stage_id,
    changed_by: createdBy,
    change_reason: null,
    changed_at: ts,
    review_date: null,
  })
  db.lead_assignments.push({
    assignment_id: nextId('lead_assignments'),
    lead_id: leadId,
    assigned_to: managerId,
    assigned_by: null,
    assignment_method: 'Automatic',
    assignment_reason: null,
    assigned_at: ts,
    unassigned_at: null,
  })
  if (input.notes) {
    db.lead_notes.push({ note_id: nextId('lead_notes'), lead_id: leadId, note_content: input.notes, created_by: createdBy, created_at: ts, updated_at: ts })
  }
  addActivity(leadId, 'lead_created', externalSource ? `Lead captured via ${externalSource}` : 'Lead created manually', { by: createdBy })
  addAudit('lead', leadId, 'created', { by: createdBy, changes: { source: externalSource ?? 'manual' } })
  notify(managerId, 'New lead received', `${fullName(lead)} is waiting for a counsellor.`, `/leads/${leadId}`)

  if (assignTo && assignTo !== managerId) {
    reassign(lead, assignTo, 'Assigned on creation by Team Manager', userById(createdBy))
  }
  return lead
}

function reassign(lead, toUserId, reason, actor) {
  const db = getDb()
  const ts = nowIso()
  const target = userById(Number(toUserId))
  if (!target || !target.is_active || !['TVI_TEAM', 'TVI_TEAM_MANAGER'].includes(target.role)) {
    validationError({ assigned_to: 'Select an eligible, active TVI Team member.' })
  }
  if (target.user_id === lead.assigned_to) validationError({ assigned_to: 'The lead is already assigned to this staff member.' })
  const previous = lead.assigned_to
  const open = db.lead_assignments.find((a) => a.lead_id === lead.lead_id && !a.unassigned_at)
  if (open) open.unassigned_at = ts
  db.lead_assignments.push({
    assignment_id: nextId('lead_assignments'),
    lead_id: lead.lead_id,
    assigned_to: target.user_id,
    assigned_by: actor.user_id,
    assignment_method: 'Manual',
    assignment_reason: reason,
    assigned_at: ts,
    unassigned_at: null,
  })
  lead.assigned_to = target.user_id
  lead.updated_at = ts
  lead.updated_by = actor.user_id

  // Pending follow-ups move to the new owner; deadlines and history are preserved.
  db.follow_up_tasks
    .filter((t) => t.lead_id === lead.lead_id && t.assigned_to === previous && ['New', 'Assigned', 'In Progress', 'Waiting'].includes(t.status))
    .forEach((t) => {
      t.assigned_to = target.user_id
      t.updated_at = ts
    })

  addActivity(lead.lead_id, 'assigned', `Reassigned from ${userRef(previous)?.name} to ${target.name}`, { by: actor.user_id, details: reason })
  addAudit('lead', lead.lead_id, 'reassigned', { by: actor.user_id, changes: { assigned_to: { from: userRef(previous)?.name, to: target.name }, reason } })
  notify(target.user_id, 'Lead assigned to you', `${fullName(lead)} was assigned to you. Reason: ${reason}`, `/leads/${lead.lead_id}`)
  if (previous !== actor.user_id && previous !== db.settings.team_manager_id) {
    notify(previous, 'Lead reassigned', `${fullName(lead)} was reassigned to ${target.name}.`, `/leads/${lead.lead_id}`)
  }
}

function leadDetail(lead) {
  return {
    ...serializeLead(lead),
    application: serializeApplication(applicationForLead(lead.lead_id)),
    documents: documentChecklist(lead),
  }
}

export const leadHandlers = [
  route.get('/leads', ({ request }) => {
    const user = requireUser(request, 'leads.view')
    const url = new URL(request.url)
    return paginate(filterLeads(user, url), url, Number(url.searchParams.get('per_page') ?? 10))
  }),

  route.post('/leads/check-duplicates', async ({ request }) => {
    requireUser(request, 'leads.view')
    const body = await readBody(request)
    return { duplicates: findDuplicates(body, body.exclude_id ? Number(body.exclude_id) : null) }
  }),

  route.post('/leads', async ({ request }) => {
    const user = requireUser(request, 'leads.create')
    const body = await readBody(request)
    const input = pickLeadInput(body)
    const errors = validateLeadInput(input)
    if (Object.keys(errors).length) validationError(errors)
    const duplicates = findDuplicates(input)
    if (duplicates.length && !body.confirm_duplicate) {
      fail(409, 'Possible duplicate lead found. Review the matches before saving.', { duplicates })
    }
    const assignTo = user.role === 'TVI_TEAM_MANAGER' && body.assigned_to ? Number(body.assigned_to) : null
    const lead = insertLead(input, { createdBy: user.user_id, assignTo })
    return json(leadDetail(lead), 201)
  }),

  /** SRS §3.3.1.2 – lead capture from the website and other authorized systems. */
  route.post('/public/leads', async ({ request }) => {
    const db = getDb()
    const apiKey = request.headers.get('X-Api-Key')
    if (!apiKey || !db.settings.api_keys.includes(apiKey)) fail(401, 'Invalid or missing API key.')
    const idempotencyKey = request.headers.get('Idempotency-Key')
    if (idempotencyKey && db.idempotency_keys[idempotencyKey]) {
      const existing = db.leads.find((l) => l.lead_id === db.idempotency_keys[idempotencyKey])
      return json({ status: 'duplicate_submission', lead_id: existing.lead_id, lead_number: existing.lead_number }, 200)
    }
    const body = await readBody(request)
    const input = pickLeadInput({ ...body, consent_status: body.consent_status ?? 'Consented' })
    const errors = validateLeadInput(input)
    if (Object.keys(errors).length) validationError(errors, 'Lead validation failed.')
    const duplicates = findDuplicates(input)
    if (duplicates.length) {
      notify(db.settings.team_manager_id, 'Possible duplicate web inquiry', `A website submission matched ${duplicates[0].full_name} (${duplicates[0].lead_number}).`, `/leads/${duplicates[0].lead_id}`)
      fail(409, 'A lead with the same contact details already exists.', { lead_id: duplicates[0].lead_id, lead_number: duplicates[0].lead_number })
    }
    const lead = insertLead(input, { createdBy: null, externalSource: body.external_source ?? 'Website application form' })
    if (idempotencyKey) db.idempotency_keys[idempotencyKey] = lead.lead_id
    return json({ status: 'created', lead_id: lead.lead_id, lead_number: lead.lead_number }, 201)
  }),

  route.get('/leads/:id', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    return leadDetail(findLeadFor(user, params.id))
  }),

  route.put('/leads/:id', async ({ request, params }) => {
    const user = requireUser(request, 'leads.edit')
    const lead = findLeadFor(user, params.id)
    const body = await readBody(request)
    const input = pickLeadInput(body)
    const merged = { ...lead, ...input }
    const errors = validateLeadInput(merged)
    if (Object.keys(errors).length) validationError(errors)
    const duplicates = findDuplicates(merged, lead.lead_id)
    if (duplicates.length && !body.confirm_duplicate) {
      fail(409, 'These details match another lead. Review the matches before saving.', { duplicates })
    }
    const changes = {}
    for (const [field, value] of Object.entries(input)) {
      if ((lead[field] ?? null) !== (value ?? null)) changes[field] = { from: lead[field] ?? null, to: value ?? null }
    }
    if (!Object.keys(changes).length) return leadDetail(lead)
    Object.assign(lead, input, { updated_at: nowIso(), updated_by: user.user_id })
    addAudit('lead', lead.lead_id, 'updated', { by: user.user_id, changes })
    addActivity(lead.lead_id, 'lead_updated', `Lead details updated (${Object.keys(changes).length} field${Object.keys(changes).length > 1 ? 's' : ''})`, { by: user.user_id })
    return leadDetail(lead)
  }),

  /** Every stage with whether the user can move this lead there now, and why not. */
  route.get('/leads/:id/stage-options', ({ request, params }) => {
    const user = requireUser(request)
    const lead = getDb().leads.find((l) => l.lead_id === Number(params.id))
    if (!lead) fail(404, 'Lead not found.')
    if (!canSeeLead(user, lead) && !can(user, 'leads.confirm_start')) fail(403, 'This lead is not assigned to you.')
    const at = nowIso()
    return {
      data: STAGES.map((stage) => {
        if (stage.stage_id === lead.current_stage_id) return { stage, state: 'current', missing: [], fields: [] }
        const permission = stage.stage_code === 'STARTED_PROGRAM' ? 'leads.confirm_start' : 'leads.change_stage'
        if (!can(user, permission)) return { stage, state: 'not_permitted', missing: ['Your role cannot move leads to this stage.'], fields: [] }
        const { missing, errors } = checkStageMove(lead, stage.stage_code, {}, user, at)
        if (missing.length) return { stage, state: 'blocked', missing, fields: [] }
        if (Object.keys(errors).length) return { stage, state: 'needs_input', missing: [], fields: Object.keys(errors) }
        return { stage, state: 'allowed', missing: [], fields: [] }
      }),
    }
  }),

  route.post('/leads/bulk-assign', async ({ request }) => {
    const user = requireUser(request, 'leads.assign')
    const { lead_ids = [], assigned_to, reason = '' } = await readBody(request)
    const errors = {}
    if (!lead_ids.length) errors.lead_ids = 'Select at least one lead.'
    if (!assigned_to) errors.assigned_to = 'Select the staff member to assign.'
    if (!reason.trim()) errors.reason = 'A reassignment reason is required.'
    if (Object.keys(errors).length) validationError(errors)
    let moved = 0
    for (const id of lead_ids) {
      const lead = findLeadFor(user, id)
      if (lead.assigned_to === Number(assigned_to)) continue
      reassign(lead, assigned_to, reason.trim(), user)
      moved++
    }
    return { moved }
  }),

  route.get('/leads/:id/audit', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const lead = findLeadFor(user, params.id)
    return {
      data: getDb()
        .audit_log.filter((a) => a.entity === 'lead' && a.entity_id === lead.lead_id)
        .sort((a, b) => b.performed_at.localeCompare(a.performed_at))
        .map((a) => ({ ...a, performer: userRef(a.performed_by) })),
    }
  }),

  /* --------------------------------------------------------- pipeline */
  route.post('/leads/:id/stage', async ({ request, params }) => {
    const user = requireUser(request)
    const body = await readBody(request)
    const to = STAGE_BY_CODE[body.to_stage_code]
    if (!to) validationError({ to_stage_code: 'Select a valid stage.' })
    const permission = to.stage_code === 'STARTED_PROGRAM' ? 'leads.confirm_start' : 'leads.change_stage'
    requireUser(request, permission)
    const lead = getDb().leads.find((l) => l.lead_id === Number(params.id))
    if (!lead) fail(404, 'Lead not found.')
    if (to.stage_code !== 'STARTED_PROGRAM' && !canSeeLead(user, lead)) fail(403, 'This lead is not assigned to you.')
    const { missing, errors } = checkStageMove(lead, to.stage_code, body, user, nowIso())
    if (missing.length || Object.keys(errors).length) {
      fail(422, `Cannot move to ${to.stage_name} yet.`, { missing, errors })
    }
    applyStageMove(lead, to.stage_code, body, user)
    return leadDetail(lead)
  }),

  route.get('/pipeline', ({ request }) => {
    const user = requireUser(request, 'leads.view')
    const url = new URL(request.url)
    const rows = filterLeads(user, url)
    const columns = STAGES.map((stage) => {
      const leads = rows.filter((r) => r.current_stage_id === stage.stage_id).sort((a, b) => a.days_in_stage - b.days_in_stage)
      return { stage, count: leads.length, leads: leads.slice(0, 40) }
    })
    const byCode = (code) => columns.find((c) => c.stage.stage_code === code).count
    return {
      columns,
      kpis: {
        total: rows.length,
        follow_up_required: rows.filter((r) => r.follow_up_required).length,
        application_started: byCode('APPLICATION_STARTED'),
        enrolled: byCode('ENROLLED'),
        lost_inactive: byCode('LOST') + byCode('INACTIVE'),
      },
    }
  }),

  route.get('/stage-changes', ({ request }) => {
    const user = requireUser(request, 'leads.view')
    const url = new URL(request.url)
    const leadId = url.searchParams.get('lead_id')
    const visible = new Map(visibleLeads(user).map((l) => [l.lead_id, l]))
    const rows = getDb()
      .lead_status_history.filter((h) => visible.has(h.lead_id) && h.from_stage_id && (!leadId || h.lead_id === Number(leadId)))
      .sort((a, b) => b.changed_at.localeCompare(a.changed_at))
      .map((h) => {
        const lead = visible.get(h.lead_id)
        return {
          ...h,
          lead: { lead_id: lead.lead_id, full_name: fullName(lead), lead_number: lead.lead_number, program_id: lead.program_id },
          from_stage: STAGE_BY_ID[h.from_stage_id],
          to_stage: STAGE_BY_ID[h.to_stage_id],
          changed_by_user: userRef(h.changed_by),
        }
      })
    return paginate(rows, url, Number(url.searchParams.get('per_page') ?? 5))
  }),

  /* ------------------------------------------------------- assignment */
  route.post('/leads/:id/assign', async ({ request, params }) => {
    const user = requireUser(request, 'leads.assign')
    const lead = findLeadFor(user, params.id)
    const { assigned_to, reason = '' } = await readBody(request)
    const errors = {}
    if (!assigned_to) errors.assigned_to = 'Select the staff member to assign.'
    if (!reason.trim()) errors.reason = 'A reassignment reason is required.'
    if (reason.length > 250) errors.reason = 'Reason must be 250 characters or fewer.'
    if (Object.keys(errors).length) validationError(errors)
    reassign(lead, assigned_to, reason.trim(), user)
    return leadDetail(lead)
  }),

  route.get('/leads/:id/assignments', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const lead = findLeadFor(user, params.id)
    return {
      data: getDb()
        .lead_assignments.filter((a) => a.lead_id === lead.lead_id)
        .sort((a, b) => b.assigned_at.localeCompare(a.assigned_at))
        .map((a) => ({ ...a, assignee: userRef(a.assigned_to), assigner: userRef(a.assigned_by) })),
    }
  }),
]

