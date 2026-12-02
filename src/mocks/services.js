import { torontoDateKey } from '@/lib/business-time'
import {
  ACTIVE_STAGE_CODES,
  INTAKES,
  LEAD_SOURCES,
  LOST_REASONS,
  OPEN_TASK_STATUSES,
  PROGRAMS,
  STAGE_BY_ID,
} from '@/lib/constants'
import { initials } from '@/lib/format'
import { getDb, nextId, nowIso } from './db'

/* ------------------------------------------------------------------ users */

export function userById(id) {
  return getDb().users.find((u) => u.user_id === id) ?? null
}

export function publicUser(user) {
  if (!user) return null
  return {
    user_id: user.user_id,
    name: user.name,
    short_name: user.short_name,
    email: user.email,
    role: user.role,
    initials: initials(user.name),
  }
}

export const userRef = (id) => publicUser(userById(id))

/* ------------------------------------------------------- write helpers */

export function addActivity(leadId, type, summary, { by = null, details = null, related = {}, at } = {}) {
  const row = {
    activity_id: nextId('lead_activity_history'),
    lead_id: leadId,
    activity_type: type,
    related_record_type: related.type ?? null,
    related_record_id: related.id ?? null,
    summary,
    details,
    performed_by: by,
    occurred_at: at ?? nowIso(),
  }
  getDb().lead_activity_history.push(row)
  return row
}

export function addAudit(entity, entityId, action, { by = null, changes = null } = {}) {
  getDb().audit_log.push({
    audit_id: nextId('audit_log'),
    entity,
    entity_id: entityId,
    action,
    changes,
    performed_by: by,
    performed_at: nowIso(),
  })
}

/** Create a notification. A dedupe key makes the call idempotent. */
export function notify(userId, title, body, link = null, dedupeKey = null, type = 'info') {
  const db = getDb()
  if (!userId) return null
  if (dedupeKey && db.notifications.some((n) => n.dedupe_key === dedupeKey && n.user_id === userId)) return null
  const row = {
    notification_id: nextId('notifications'),
    user_id: userId,
    type,
    title,
    body,
    link,
    is_read: false,
    created_at: nowIso(),
    dedupe_key: dedupeKey,
  }
  db.notifications.push(row)
  return row
}

export function createTask(lead, fields, by) {
  const ts = nowIso()
  const row = {
    task_id: nextId('follow_up_tasks'),
    lead_id: lead.lead_id,
    subject: fields.subject,
    description: fields.description ?? null,
    category: fields.category ?? 'Call',
    assigned_to: fields.assigned_to ?? lead.assigned_to,
    priority: fields.priority ?? 'Normal',
    start_at: fields.start_at ?? ts,
    due_at: fields.due_at,
    status: 'Assigned',
    completed_at: null,
    created_by: by,
    completed_by: null,
    created_at: ts,
    updated_at: ts,
    completion_outcome: null,
    reschedule_reason: null,
    original_due_at: fields.due_at,
    creation_method: fields.creation_method ?? 'Manual',
    reminder_reference: fields.reminder_reference ?? null,
    escalated_at: null,
  }
  getDb().follow_up_tasks.push(row)
  addActivity(lead.lead_id, 'task_created', `Task created: ${row.subject}`, {
    by,
    related: { type: 'task', id: row.task_id },
  })
  return row
}

/* ------------------------------------------------------------- reading */

export const fullName = (lead) => `${lead.first_name} ${lead.last_name}`

export const isOpenTask = (task) => OPEN_TASK_STATUSES.includes(task.status)

export function buildTaskIndex() {
  const index = new Map()
  for (const task of getDb().follow_up_tasks) {
    if (!index.has(task.lead_id)) index.set(task.lead_id, [])
    index.get(task.lead_id).push(task)
  }
  return index
}

export function applicationForLead(leadId) {
  return getDb().applications.find((a) => a.lead_id === leadId) ?? null
}

export function serializeApplication(app) {
  if (!app) return null
  return {
    ...app,
    program: PROGRAMS.find((p) => p.program_id === app.program_id) ?? null,
    intake: INTAKES.find((i) => i.intake_id === app.intake_id) ?? null,
    owner: userRef(app.owner_id),
  }
}

/** Lead row with computed fields used across the UI. */
export function serializeLead(lead, { now, taskIndex } = {}) {
  const stage = STAGE_BY_ID[lead.current_stage_id]
  const nowMs = new Date(now ?? nowIso()).getTime()
  const tasks = (taskIndex ?? buildTaskIndex()).get(lead.lead_id) ?? []
  const open = tasks.filter(isOpenTask).sort((a, b) => a.due_at.localeCompare(b.due_at))
  const todayKey = torontoDateKey(nowMs)
  const overdue = open.filter((t) => new Date(t.due_at).getTime() < nowMs)
  const dueToday = open.filter((t) => torontoDateKey(t.due_at) === todayKey)
  const future = open.filter((t) => new Date(t.due_at).getTime() >= nowMs)
  const isActive = ACTIVE_STAGE_CODES.includes(stage.stage_code)
  const settings = getDb().settings

  return {
    ...lead,
    full_name: fullName(lead),
    stage: { stage_id: stage.stage_id, stage_code: stage.stage_code, stage_name: stage.stage_name },
    source: LEAD_SOURCES.find((s) => s.source_id === lead.lead_source_id) ?? null,
    program: PROGRAMS.find((p) => p.program_id === lead.program_id) ?? null,
    assignee: userRef(lead.assigned_to),
    is_unassigned: lead.assigned_to === settings.team_manager_id,
    lost_reason: LOST_REASONS.find((r) => r.reason_id === lead.lost_reason_id) ?? null,
    days_in_stage: Math.max(0, Math.floor((nowMs - new Date(lead.stage_entered_at).getTime()) / 86_400_000)),
    next_follow_up: open[0] ? { task_id: open[0].task_id, subject: open[0].subject, due_at: open[0].due_at } : null,
    next_follow_up_at: open[0]?.due_at ?? null,
    open_task_count: open.length,
    overdue_task_count: overdue.length,
    due_today_count: dueToday.length,
    follow_up_required: isActive && (overdue.length > 0 || dueToday.length > 0),
    needs_next_action: isActive && future.length === 0,
    is_active: isActive,
  }
}

/** Leads the given user may see (SRS: team members see their own, manager sees the team). */
export function visibleLeads(user, { includeAll = false } = {}) {
  const leads = getDb().leads
  if (includeAll || ['TVI_TEAM_MANAGER', 'MANAGEMENT_OPERATOR'].includes(user.role)) return leads
  if (user.role === 'TVI_TEAM') return leads.filter((l) => l.assigned_to === user.user_id)
  return []
}

export function canSeeLead(user, lead) {
  if (!lead) return false
  if (['TVI_TEAM_MANAGER', 'MANAGEMENT_OPERATOR'].includes(user.role)) return true
  return user.role === 'TVI_TEAM' && lead.assigned_to === user.user_id
}

/* --------------------------------------------------------- validation */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const normalizePhone = (value = '') => value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')

export function validateLeadInput(data) {
  const errors = {}
  const required = {
    first_name: 'First name',
    last_name: 'Last name',
    phone_number: 'Phone',
    email: 'Email',
    preferred_contact_method: 'Preferred contact method',
    program_id: 'Program interest',
    lead_source_id: 'Lead source',
    consent_status: 'Consent status',
    residential_status: 'Residential status',
  }
  for (const [field, label] of Object.entries(required)) {
    if (data[field] === undefined || data[field] === null || String(data[field]).trim() === '') {
      errors[field] = `${label} is required.`
    }
  }
  if (data.first_name && data.first_name.length > 100) errors.first_name = 'First name must be 100 characters or fewer.'
  if (data.last_name && data.last_name.length > 100) errors.last_name = 'Last name must be 100 characters or fewer.'
  if (data.email && !EMAIL_RE.test(data.email)) errors.email = 'Enter a valid email address.'
  if (data.phone_number) {
    const digits = normalizePhone(data.phone_number)
    if (digits.length < 10 || digits.length > 15) errors.phone_number = 'Enter a valid phone number.'
  }
  if (data.notes && data.notes.length > 1000) errors.notes = 'Notes must be 1,000 characters or fewer.'
  if (data.program_id && !PROGRAMS.some((p) => p.program_id === Number(data.program_id))) errors.program_id = 'Select an existing program.'
  if (data.lead_source_id && !LEAD_SOURCES.some((s) => s.source_id === Number(data.lead_source_id))) errors.lead_source_id = 'Select an existing lead source.'
  return errors
}

export function findDuplicates(data, excludeId = null) {
  const email = data.email?.trim().toLowerCase()
  const phone = normalizePhone(data.phone_number)
  const name = `${data.first_name ?? ''} ${data.last_name ?? ''}`.trim().toLowerCase()
  return getDb()
    .leads.filter((l) => l.lead_id !== excludeId)
    .map((l) => {
      const reasons = []
      if (email && l.email.toLowerCase() === email) reasons.push('email')
      if (phone && normalizePhone(l.phone_number) === phone) reasons.push('phone')
      if (name && fullName(l).toLowerCase() === name) reasons.push('name')
      return reasons.length
        ? {
            lead_id: l.lead_id,
            lead_number: l.lead_number,
            full_name: fullName(l),
            email: l.email,
            phone_number: l.phone_number,
            stage_name: STAGE_BY_ID[l.current_stage_id].stage_name,
            assignee: userRef(l.assigned_to),
            matched_on: reasons,
          }
        : null
    })
    .filter(Boolean)
}

/* ------------------------------------------------- document checklist */

const STAGE_ORDER = Object.fromEntries(
  ['NEW_LEAD', 'CONTACT_ATTEMPTED', 'CONTACTED', 'INTERESTED', 'APPLICATION_STARTED', 'APPLICATION_SUBMITTED', 'ACCEPTED', 'DEPOSIT_PAID', 'ENROLLED', 'STARTED_PROGRAM'].map(
    (code, i) => [code, i],
  ),
)

/**
 * Required admission documents for a lead (Slate-style checklist). The base set applies
 * to everyone; language proof is added for international applicants and the signed
 * application form once the application is submitted.
 */
export function documentChecklist(lead, todayKey = torontoDateKey(nowIso())) {
  const stageCode = STAGE_BY_ID[lead.current_stage_id].stage_code
  const order = STAGE_ORDER[stageCode] ?? 0
  const required = [
    { type: 'ID Proof', label: 'Government ID (passport or PR card)' },
    { type: 'Education', label: 'Academic transcript' },
  ]
  if (lead.residential_status === 'International') required.push({ type: 'Language Proof', label: 'English language test result' })
  if (order >= STAGE_ORDER.APPLICATION_SUBMITTED) required.push({ type: 'Application', label: 'Signed application form' })
  const docs = getDb().lead_documents.filter((d) => d.lead_id === lead.lead_id && d.is_current_version && !d.is_archived)
  const items = required.map((req) => {
    const doc = docs.filter((d) => d.document_type === req.type).sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at))[0]
    let status = 'Missing'
    if (doc) {
      if (doc.expiry_date && doc.expiry_date < todayKey) status = 'Expired'
      else status = doc.verification_status === 'Valid' ? 'Verified' : doc.verification_status
    }
    return { ...req, status, document_id: doc?.document_id ?? null, document_title: doc?.document_title ?? null }
  })
  const verified = items.filter((i) => i.status === 'Verified').length
  return { items, verified, total: items.length, complete: verified === items.length }
}
