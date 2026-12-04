import { can } from '@/lib/permissions'
import {
  LOST_REASONS,
  STAGE_BY_CODE,
  STAGE_BY_ID,
  STAGE_REQUIREMENTS,
  TWO_WAY_OUTCOMES,
} from '@/lib/constants'
import { getDb, nextId, nowIso } from './db'
import {
  addActivity,
  addAudit,
  applicationForLead,
  createTask,
  isOpenTask,
  notify,
  userRef,
} from './services'
import { createOrLinkStudent } from './students'

const CONTACT_TASK_CATEGORIES = ['Call', 'Email', 'WhatsApp', 'Meeting']
const SUBMITTED_STATUSES = ['Submitted', 'Under Review', 'Additional Docs Required', 'Approved', 'Enrolled']

function leadFacts(lead, now) {
  const db = getDb()
  const comms = db.lead_communications.filter((c) => c.lead_id === lead.lead_id)
  const tasks = db.follow_up_tasks.filter((t) => t.lead_id === lead.lead_id)
  const nowMs = new Date(now).getTime()
  return {
    hasContactAttempt:
      comms.some((c) => c.direction === 'Outbound') ||
      tasks.some((t) => t.status === 'Completed' && CONTACT_TASK_CATEGORIES.includes(t.category)),
    hasTwoWayContact: comms.some((c) => c.direction === 'Inbound' || TWO_WAY_OUTCOMES.includes(c.communication_outcome)),
    hasNextAction: tasks.some((t) => isOpenTask(t) && new Date(t.due_at).getTime() >= nowMs),
    application: applicationForLead(lead.lead_id),
  }
}

/**
 * Validate a stage change against the SRS minimum requirements.
 * Returns { missing: string[], errors: {field: message} } – both empty when the move is allowed.
 */
export function checkStageMove(lead, toCode, payload, user, now = nowIso()) {
  const missing = []
  const errors = {}
  const from = STAGE_BY_ID[lead.current_stage_id]
  const facts = leadFacts(lead, now)
  const app = facts.application

  if (from.stage_code === toCode) {
    missing.push(`The lead is already in ${from.stage_name}.`)
    return { missing, errors }
  }

  switch (toCode) {
    case 'NEW_LEAD':
      if (!lead.first_name || !(lead.phone_number || lead.email) || !lead.lead_source_id) {
        missing.push(STAGE_REQUIREMENTS.NEW_LEAD)
      }
      break
    case 'CONTACT_ATTEMPTED':
      if (!facts.hasContactAttempt) missing.push('Log a call, email or other outreach attempt first.')
      break
    case 'CONTACTED':
      if (!facts.hasTwoWayContact) {
        missing.push('Record a two-way conversation or a reply from the lead. An unanswered call does not qualify.')
      }
      break
    case 'INTERESTED':
      if (!lead.program_id) missing.push('Confirm the program of interest.')
      if (!facts.hasNextAction && !(payload.next_action?.subject && payload.next_action?.due_at)) {
        errors.next_action = 'Record the next action (subject and due date).'
      }
      break
    case 'APPLICATION_STARTED':
      if (!app) missing.push('No linked application record exists. Use “Convert to Application” to create one.')
      break
    case 'APPLICATION_SUBMITTED':
      if (!app) missing.push('No linked application record exists.')
      else if (!SUBMITTED_STATUSES.includes(app.status)) {
        missing.push(`Application ${app.application_number} has not been submitted yet (status: ${app.status}).`)
      }
      break
    case 'ACCEPTED':
      if (!app || !SUBMITTED_STATUSES.includes(app.status)) missing.push('The application must be submitted before an admissions decision.')
      if (!payload.reason?.trim()) errors.reason = 'Record the admissions decision note.'
      break
    case 'DEPOSIT_PAID':
      if (!app?.deposit_confirmed_at) missing.push("Finance has not confirmed a qualifying payment against TVI's deposit requirement.")
      break
    case 'ENROLLED':
      if (!app?.decision_recorded_at) missing.push('Acceptance decision is not recorded.')
      if (!app?.deposit_confirmed_at) missing.push('Deposit / payment arrangement is not confirmed by Finance.')
      if (!app?.contract_signed_at) missing.push('Enrollment contract is not signed.')
      break
    case 'STARTED_PROGRAM':
      if (!can(user, 'leads.confirm_start')) {
        missing.push('Only an authorized academic or student administration user can confirm the program start.')
      }
      if (from.stage_code !== 'ENROLLED') missing.push('The lead must be Enrolled before the program start can be confirmed.')
      break
    case 'DEFERRED':
      if (!payload.reason?.trim()) errors.reason = 'A deferral reason is required.'
      if (!payload.revised_intake_date && !payload.review_date) errors.review_date = 'Enter a revised intake date or a review date.'
      break
    case 'LOST':
      if (!payload.lost_reason_id) errors.lost_reason_id = 'Select a closure reason.'
      break
    case 'INACTIVE':
      if (!payload.reason?.trim()) errors.reason = 'An inactivity reason is required.'
      if (!payload.review_date) errors.review_date = 'A review date is required.'
      break
    default:
      missing.push('Unknown stage.')
  }
  return { missing, errors }
}

/** Apply a validated stage change and write history, activity, audit and notifications. */
export function applyStageMove(lead, toCode, payload, user) {
  const db = getDb()
  const ts = nowIso()
  const from = STAGE_BY_ID[lead.current_stage_id]
  const to = STAGE_BY_CODE[toCode]
  const app = applicationForLead(lead.lead_id)
  let reason = payload.reason?.trim() || null

  if (toCode === 'INTERESTED' && payload.next_action?.subject && payload.next_action?.due_at) {
    createTask(lead, { subject: payload.next_action.subject, due_at: payload.next_action.due_at, category: 'Call' }, user.user_id)
  }
  if (toCode === 'ACCEPTED' && app) {
    app.status = 'Approved'
    app.decision_recorded_at = ts
    app.updated_at = ts
  }
  if (toCode === 'LOST') {
    const lostReason = LOST_REASONS.find((r) => r.reason_id === Number(payload.lost_reason_id))
    lead.lost_reason_id = lostReason?.reason_id ?? null
    lead.lost_reason_details = payload.details?.trim() || null
    lead.closed_by = user.user_id
    lead.closed_at = ts
    reason = [lostReason?.reason_name, lead.lost_reason_details].filter(Boolean).join(' – ')
  }
  if (toCode === 'DEFERRED') {
    lead.deferral_reason = reason
    lead.revised_intake_date = payload.revised_intake_date || null
    lead.review_date = payload.review_date || null
  }
  if (toCode === 'INACTIVE') {
    lead.inactivity_reason = reason
    lead.review_date = payload.review_date
  }
  if (toCode === 'ENROLLED' && app) {
    const { student, created } = createOrLinkStudent(db, lead, app, nextId, ts)
    app.status = 'Enrolled'
    app.updated_at = ts
    lead.conversion_status = 'Enrolled'
    // Confirming enrollment again must not record a second conversion.
    if (!db.lead_conversions.some((c) => c.lead_id === lead.lead_id && c.conversion_type === 'Enrollment' && c.conversion_status === 'Completed')) {
      db.lead_conversions.push({
        conversion_id: nextId('lead_conversions'),
        lead_id: lead.lead_id,
        application_id: app.application_id,
        student_id: student.student_number,
        conversion_type: 'Enrollment',
        conversion_status: 'Completed',
        conversion_method: 'Automatic',
        failure_reason: null,
        converted_by: user.user_id,
        converted_at: ts,
        created_at: ts,
        updated_at: ts,
      })
      addActivity(lead.lead_id, 'application_updated', `Student record ${student.student_number} ${created ? 'created' : 'linked'}`, {
        by: user.user_id,
        related: { type: 'student', id: student.student_id },
      })
    }
  }
  if (['LOST', 'INACTIVE'].includes(from.stage_code) && !['LOST', 'INACTIVE'].includes(toCode)) {
    lead.closed_by = null
    lead.closed_at = null
  }

  lead.current_stage_id = to.stage_id
  lead.stage_entered_at = ts
  lead.updated_at = ts
  lead.updated_by = user.user_id

  const history = {
    history_id: nextId('lead_status_history'),
    lead_id: lead.lead_id,
    from_stage_id: from.stage_id,
    to_stage_id: to.stage_id,
    changed_by: user.user_id,
    change_reason: reason,
    changed_at: ts,
    review_date: lead.review_date && ['DEFERRED', 'INACTIVE'].includes(toCode) ? lead.review_date : null,
  }
  db.lead_status_history.push(history)
  addActivity(lead.lead_id, 'stage_changed', `Moved from ${from.stage_name} to ${to.stage_name}`, {
    by: user.user_id,
    details: reason,
  })
  addAudit('lead', lead.lead_id, 'stage_changed', {
    by: user.user_id,
    changes: { current_stage: { from: from.stage_name, to: to.stage_name }, reason },
  })
  if (lead.assigned_to !== user.user_id) {
    notify(
      lead.assigned_to,
      'Lead stage changed',
      `${lead.first_name} ${lead.last_name} moved to ${to.stage_name} by ${userRef(user.user_id).name}.`,
      `/leads/${lead.lead_id}`,
    )
  }
  return history
}
