import { addBusinessHours, torontoDateKey } from '@/lib/business-time'
import { STAGE_BY_ID, STAGES } from '@/lib/constants'
import { getDb, nowIso } from '../db'
import { paginate, requireUser, route } from '../http'
import { applicationForLead, fullName, isOpenTask, serializeLead, buildTaskIndex, userRef, visibleLeads } from '../services'

const PENDING_APP_STATUSES = { Submitted: 'Submitted', 'Under Review': 'Under Review', 'Additional Docs Required': 'Docs Required' }
const REQUIRED_DOC_TYPES = ['ID Proof', 'Education']
/** SRS §3.2 item 12 – captures, submissions, uploads, stage changes, follow-ups, overdue tasks. */
const RECENT_ACTIVITY_TYPES = [
  'lead_created',
  'application_created',
  'application_updated',
  'document_uploaded',
  'document_replaced',
  'stage_changed',
  'communication_logged',
  'task_completed',
  'escalated',
  'assigned',
]

function scopeLeads(user, view) {
  const leads = visibleLeads(user)
  if (user.role === 'TVI_TEAM') return leads
  if (view === 'mine') return leads.filter((l) => l.assigned_to === user.user_id)
  return leads
}

const stageCode = (lead) => STAGE_BY_ID[lead.current_stage_id].stage_code
const PRIORITY_ORDER = { Critical: 0, High: 1, Normal: 2, Low: 3 }

/** SRS §3.2 item 11 – applicants requiring attention or further action. */
function buildActionItems(leads, nowAt) {
  const db = getDb()
  const nowMs = Date.parse(nowAt)
  const today = torontoDateKey(nowAt)
  const cal = db.settings.business_calendar
  const tasksByLead = buildTaskIndex()
  const items = []
  const base = (lead) => ({
    lead_id: lead.lead_id,
    lead_number: lead.lead_number,
    applicant: fullName(lead),
    program_id: lead.program_id,
    stage: STAGE_BY_ID[lead.current_stage_id],
    assignee: userRef(lead.assigned_to),
  })

  for (const lead of leads) {
    const code = stageCode(lead)
    const tasks = (tasksByLead.get(lead.lead_id) ?? []).filter(isOpenTask)
    const app = applicationForLead(lead.lead_id)
    const hasAttempt = db.lead_communications.some((c) => c.lead_id === lead.lead_id && c.direction === 'Outbound')

    if (code === 'NEW_LEAD' && !hasAttempt) {
      const due = addBusinessHours(new Date(lead.created_at), 4, cal).toISOString()
      items.push({ ...base(lead), key: `contact-${lead.lead_id}`, category: 'new_lead', action_required: 'Make first contact', priority: Date.parse(due) < nowMs ? 'High' : 'Normal', due_at: due, status: Date.parse(due) < nowMs ? 'Overdue' : 'Open' })
    }
    for (const task of tasks) {
      const overdue = Date.parse(task.due_at) < nowMs
      const dueToday = torontoDateKey(task.due_at) === today
      if (!overdue && !dueToday) continue
      items.push({
        ...base(lead),
        key: `task-${task.task_id}`,
        category: overdue ? 'overdue_follow_up' : 'follow_up_today',
        action_required: task.subject,
        priority: task.escalated_at ? 'Critical' : overdue ? 'High' : task.priority,
        due_at: task.due_at,
        status: task.escalated_at ? 'Escalated' : overdue ? 'Overdue' : task.status,
        task_id: task.task_id,
      })
    }
    if (app && ['APPLICATION_STARTED', 'APPLICATION_SUBMITTED'].includes(code)) {
      const docs = db.lead_documents.filter((d) => d.lead_id === lead.lead_id && d.is_current_version && !d.is_archived)
      const missing = REQUIRED_DOC_TYPES.filter((type) => !docs.some((d) => d.document_type === type && d.verification_status !== 'Rejected'))
      if (missing.length || app.status === 'Additional Docs Required') {
        items.push({ ...base(lead), key: `docs-${lead.lead_id}`, category: 'missing_documents', action_required: missing.length ? `Request missing ${missing.join(' & ').toLowerCase()}` : 'Collect additional documents', priority: 'Normal', due_at: null, status: 'Open' })
      }
    }
    if (code === 'APPLICATION_SUBMITTED') {
      items.push({ ...base(lead), key: `decision-${lead.lead_id}`, category: 'awaiting_decision', action_required: 'Record admissions decision', priority: 'Normal', due_at: null, status: 'Waiting' })
    }
    if (code === 'ACCEPTED' && !app?.deposit_confirmed_at) {
      items.push({ ...base(lead), key: `deposit-${lead.lead_id}`, category: 'deposit_awaiting', action_required: 'Deposit awaiting payment', priority: 'Normal', due_at: null, status: 'Waiting' })
    }
    if (['ACCEPTED', 'DEPOSIT_PAID'].includes(code) && app && !app.contract_signed_at) {
      items.push({ ...base(lead), key: `contract-${lead.lead_id}`, category: 'unsigned_contract', action_required: 'Follow up on unsigned contract', priority: code === 'DEPOSIT_PAID' ? 'High' : 'Normal', due_at: null, status: 'Open' })
    }
  }
  return items.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999'))
}

export const dashboardHandlers = [
  route.get('/dashboard', ({ request }) => {
    const user = requireUser(request, 'dashboard.view')
    if (!['TVI_TEAM', 'TVI_TEAM_MANAGER', 'MANAGEMENT_OPERATOR'].includes(user.role)) {
      return { limited: true }
    }
    const db = getDb()
    const url = new URL(request.url)
    const view = url.searchParams.get('view') ?? (user.role === 'TVI_TEAM' ? 'mine' : 'team')
    const nowAt = nowIso()
    const nowMs = Date.parse(nowAt)
    const today = torontoDateKey(nowAt)
    const leads = scopeLeads(user, view)
    const leadIds = new Set(leads.map((l) => l.lead_id))
    const leadById = new Map(leads.map((l) => [l.lead_id, l]))
    const taskIndex = buildTaskIndex()
    const tasks = db.follow_up_tasks.filter((t) => leadIds.has(t.lead_id) && (user.role !== 'TVI_TEAM' || t.assigned_to === user.user_id))
    const openTasks = tasks.filter(isOpenTask)
    const apps = db.applications.filter((a) => leadIds.has(a.lead_id))
    const activeCodes = ['NEW_LEAD', 'CONTACT_ATTEMPTED', 'CONTACTED', 'INTERESTED', 'APPLICATION_STARTED', 'APPLICATION_SUBMITTED', 'ACCEPTED', 'DEPOSIT_PAID']

    const pendingApplications = Object.entries(PENDING_APP_STATUSES).map(([status, label]) => ({
      status,
      label,
      count: apps.filter((a) => a.status === status).length,
    }))

    // SRS §3.2 item 4: today's work – overdue first, then due today, with the lead's contact details.
    const queue = openTasks
      .filter((t) => Date.parse(t.due_at) < nowMs || torontoDateKey(t.due_at) === today)
      .sort((a, b) => {
        const ao = Date.parse(a.due_at) < nowMs ? 0 : 1
        const bo = Date.parse(b.due_at) < nowMs ? 0 : 1
        return ao - bo || a.due_at.localeCompare(b.due_at)
      })
      .map((t) => {
        const lead = leadById.get(t.lead_id)
        return {
          ...t,
          assignee: userRef(t.assigned_to),
          is_overdue: Date.parse(t.due_at) < nowMs,
          lead: {
            lead_id: lead.lead_id,
            full_name: fullName(lead),
            phone_number: lead.phone_number,
            email: lead.email,
            program_id: lead.program_id,
            stage: STAGE_BY_ID[lead.current_stage_id],
          },
        }
      })
    const doneToday = tasks.filter((t) => t.status === 'Completed' && t.completed_at && torontoDateKey(t.completed_at) === today).length

    const pendingDocuments = []
    for (const doc of db.lead_documents) {
      if (!leadIds.has(doc.lead_id) || !doc.is_current_version || doc.is_archived) continue
      const expired = doc.expiry_date && doc.expiry_date < today
      if (doc.verification_status === 'Pending' || doc.verification_status === 'Rejected' || expired) {
        pendingDocuments.push({
          key: `doc-${doc.document_id}`,
          lead_id: doc.lead_id,
          student_name: fullName(leadById.get(doc.lead_id)),
          document_type: doc.document_type,
          document_title: doc.document_title,
          status: expired ? 'Expired' : doc.verification_status,
        })
      }
    }
    for (const lead of leads) {
      if (!applicationForLead(lead.lead_id) || !['APPLICATION_STARTED', 'APPLICATION_SUBMITTED'].includes(stageCode(lead))) continue
      for (const type of REQUIRED_DOC_TYPES) {
        if (!db.lead_documents.some((d) => d.lead_id === lead.lead_id && d.document_type === type && d.is_current_version && !d.is_archived)) {
          pendingDocuments.push({ key: `missing-${lead.lead_id}-${type}`, lead_id: lead.lead_id, student_name: fullName(lead), document_type: type, document_title: null, status: 'Missing' })
        }
      }
    }

    const actionItems = buildActionItems(leads, nowAt)
    const recentActivity = db.lead_activity_history
      .filter((a) => leadIds.has(a.lead_id) && RECENT_ACTIVITY_TYPES.includes(a.activity_type))
      .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.activity_id - a.activity_id)
      .slice(0, 8)
      .map((a) => ({ ...a, lead_name: fullName(leadById.get(a.lead_id)), performer: userRef(a.performed_by) }))

    return {
      view,
      now: nowAt,
      summary: {
        active_leads: leads.filter((l) => activeCodes.includes(stageCode(l))).length,
        pending_applications: pendingApplications.reduce((sum, p) => sum + p.count, 0),
        follow_ups_due_today: openTasks.filter((t) => torontoDateKey(t.due_at) === today).length,
        overdue_tasks: openTasks.filter((t) => Date.parse(t.due_at) < nowMs).length,
        loas_pending: leads.filter((l) => stageCode(l) === 'ACCEPTED').length,
      },
      pipeline: STAGES.map((stage) => ({ ...stage, count: leads.filter((l) => l.current_stage_id === stage.stage_id).length })),
      total_leads: leads.length,
      today_queue: queue.slice(0, 8),
      today_queue_total: queue.length,
      done_today: doneToday,
      new_leads: [...leads]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 5)
        .map((l) => serializeLead(l, { now: nowAt, taskIndex })),
      pending_applications: pendingApplications,
      pending_documents: pendingDocuments.slice(0, 6),
      pending_documents_total: pendingDocuments.length,
      action_items: actionItems.slice(0, 6),
      action_items_total: actionItems.length,
      recent_activity: recentActivity,
    }
  }),

  route.get('/action-items', ({ request }) => {
    const user = requireUser(request, 'leads.view')
    const url = new URL(request.url)
    const view = url.searchParams.get('view') ?? (user.role === 'TVI_TEAM' ? 'mine' : 'team')
    const category = url.searchParams.get('category')
    let items = buildActionItems(scopeLeads(user, view), nowIso())
    if (category) items = items.filter((i) => i.category === category)
    return paginate(items, url, 15)
  }),
]
