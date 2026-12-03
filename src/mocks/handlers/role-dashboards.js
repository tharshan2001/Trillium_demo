import { torontoDateKey } from '@/lib/business-time'
import { INTAKES, LEAD_SOURCES, PROGRAMS, STAGE_BY_ID } from '@/lib/constants'
import { getDb, nowIso } from '../db'
import { fail, readBody, requireUser, route, validationError } from '../http'
import { notify, userRef } from '../services'
import { CAMPUSES, COHORTS, MANAGERS, STUDENT_STATUSES } from '../role-data'

const DAY = 24 * 60 * 60 * 1000

/** Funnel steps: a lead counts at a step once it has ever reached that stage. */
const FUNNEL = [
  ['Leads', 1],
  ['Contacted', 3],
  ['Interested', 4],
  ['Applied', 6],
  ['Accepted', 7],
  ['Deposit Paid', 8],
  ['Enrolled', 9],
]

function highestStage(db) {
  const best = new Map()
  for (const h of db.lead_status_history) {
    const order = STAGE_BY_ID[h.to_stage_id].display_order
    if (order <= 10 && order > (best.get(h.lead_id) ?? 0)) best.set(h.lead_id, order)
  }
  for (const l of db.leads) {
    const order = STAGE_BY_ID[l.current_stage_id].display_order
    if (order <= 10 && order > (best.get(l.lead_id) ?? 0)) best.set(l.lead_id, order)
  }
  return best
}

function kpi(key, label, value, { target = null, previous = null, format = 'number', higherIsBetter = true, trend = [] } = {}) {
  const diff = target === null ? null : value - target
  const onTrack = target === null ? null : higherIsBetter ? value >= target : value <= target
  const near = target === null ? false : Math.abs(value - target) <= Math.abs(target) * 0.1
  return {
    key,
    label,
    value,
    target,
    difference: diff,
    previous,
    format,
    trend,
    status: target === null ? 'neutral' : onTrack ? 'on_track' : near ? 'at_risk' : 'off_track',
  }
}

function serializeActivity(a, user) {
  return {
    ...a,
    responsible: userRef(a.responsible_id),
    notes: a.notes.map((n) => ({ ...n, author: userRef(n.by) })),
    is_overdue: a.status !== 'Completed' && Date.parse(a.due_at) < Date.parse(nowIso()),
    can_edit: a.responsible_id === user.user_id,
  }
}

function findActivity(id) {
  const activity = getDb().operator_activities.find((a) => a.activity_id === Number(id))
  if (!activity) fail(404, 'Activity not found.')
  return activity
}

function requireOwner(user, activity) {
  if (activity.responsible_id !== user.user_id) fail(403, "Other managers' activities are view-only.")
}

export const roleDashboardHandlers = [
  /** SRS §3.2.2 – Management Operator executive dashboard. */
  route.get('/dashboard/operator', ({ request }) => {
    const user = requireUser(request, 'dashboard.executive')
    const db = getDb()
    const p = new URL(request.url).searchParams
    const nowAt = nowIso()
    const nowMs = Date.parse(nowAt)
    const days = Number(p.get('days') ?? 30)
    const fromMs = nowMs - days * DAY
    const prevFromMs = fromMs - days * DAY
    const intake = INTAKES.find((i) => i.intake_id === Number(p.get('intake_id')))

    const matches = (l) =>
      (!p.get('program_id') || l.program_id === Number(p.get('program_id'))) &&
      (!p.get('lead_source_id') || l.lead_source_id === Number(p.get('lead_source_id'))) &&
      (!intake || l.preferred_start_date === intake.start_date)
    const leads = db.leads.filter(matches)
    const inPeriod = leads.filter((l) => Date.parse(l.created_at) >= fromMs)
    const inPrev = leads.filter((l) => Date.parse(l.created_at) >= prevFromMs && Date.parse(l.created_at) < fromMs)
    const best = highestStage(db)
    const reached = (list, order) => list.filter((l) => (best.get(l.lead_id) ?? 0) >= order).length
    const conversion = (list) => (list.length ? Math.round((reached(list, 9) / list.length) * 1000) / 10 : 0)

    // Weekly new-lead counts for the sparkline.
    const weekly = Array.from({ length: 8 }, (_, i) => {
      const end = nowMs - (7 - i) * 7 * DAY
      return leads.filter((l) => Date.parse(l.created_at) > end - 7 * DAY && Date.parse(l.created_at) <= end).length
    })

    const cash = db.operator_cash_collections
    const lastCash = cash.at(-1)
    const prevCash = cash.at(-2)

    const groups = [
      {
        key: 'recruitment',
        label: 'Recruitment',
        kpis: [
          kpi('new_leads', 'New leads', inPeriod.length, { target: Math.round(days * 1.1), previous: inPrev.length, trend: weekly }),
          kpi('applications', 'Applications submitted', reached(inPeriod, 6), { target: Math.round(days * 0.25), previous: reached(inPrev, 6) }),
          kpi('enrolments', 'Enrolments', reached(inPeriod, 9), { target: Math.round(days * 0.12), previous: reached(inPrev, 9) }),
          kpi('conversion', 'Lead-to-enrolment rate', conversion(inPeriod), { target: 12, previous: conversion(inPrev), format: 'percent' }),
        ],
      },
      {
        key: 'students',
        label: 'Students',
        kpis: [
          kpi('active_students', 'Active students', 412, { target: 450, previous: 396, trend: [371, 380, 384, 391, 396, 401, 408, 412] }),
          kpi('retention', 'Retention rate', 91.4, { target: 90, previous: 90.2, format: 'percent' }),
          kpi('attendance', 'Average attendance', 86.7, { target: 90, previous: 88.1, format: 'percent' }),
        ],
      },
      {
        key: 'finance',
        label: 'Finance',
        kpis: [
          kpi('cash_collected', 'Cash collected (month)', lastCash.collected, { target: lastCash.target, previous: prevCash.collected, format: 'currency', trend: cash.map((c) => c.collected) }),
          kpi('receivables_60', 'Receivables over 60 days', 48250, { target: 35000, previous: 41200, format: 'currency', higherIsBetter: false }),
          kpi('deposit_rate', 'Deposit collection rate', 82, { target: 85, previous: 79, format: 'percent' }),
        ],
      },
      {
        key: 'cohorts',
        label: 'Cohorts',
        kpis: [
          kpi('cohort_fill', 'Upcoming cohort fill rate', 74, { target: 85, previous: 69, format: 'percent' }),
          kpi('cohorts_running', 'Cohorts running', 14, { target: 14, previous: 13 }),
          kpi('graduation', 'Graduation rate', 88, { target: 85, previous: 86, format: 'percent' }),
        ],
      },
    ]

    const managerId = Number(p.get('manager_id')) || null
    const activities = db.operator_activities
      .filter((a) => !managerId || a.responsible_id === managerId)
      .map((a) => serializeActivity(a, user))
      .sort((a, b) => Number(a.status === 'Completed') - Number(b.status === 'Completed') || a.due_at.localeCompare(b.due_at))

    const placements = db.placement_students
    return {
      updated_at: nowAt,
      filters: {
        programs: PROGRAMS,
        intakes: INTAKES,
        campuses: CAMPUSES,
        cohorts: COHORTS,
        student_statuses: STUDENT_STATUSES,
        lead_sources: LEAD_SOURCES,
        managers: MANAGERS,
      },
      kpi_groups: groups,
      funnel: FUNNEL.map(([label, order]) => ({ label, count: reached(inPeriod, order) })),
      cash_collections: cash,
      receivables: [
        { bucket: 'Current', amount: 126400 },
        { bucket: '1–30 days', amount: 38900 },
        { bucket: '31–60 days', amount: 21700 },
        { bucket: '61–90 days', amount: 27400 },
        { bucket: 'Over 90 days', amount: 20850 },
      ],
      activities,
      quick_links: [
        { key: 'students', label: 'Students & Cohorts', to: '/soon/students', alerts: db.lms_at_risk.filter((r) => r.risk_level === 'High').length, alert_label: 'high-risk learners' },
        { key: 'finance', label: 'Finance & Payments', to: '/soon/finance', alerts: 7, alert_label: 'overdue accounts' },
        { key: 'placements', label: 'Placements', to: '/soon/placements', alerts: placements.filter((s) => s.status === 'Awaiting Placement').length, alert_label: 'awaiting placement' },
        { key: 'reports', label: 'Reports & Compliance', to: '/soon/reports', alerts: 2, alert_label: 'filings due' },
      ],
      news: db.operator_news,
    }
  }),

  route.post('/dashboard/operator/activities', async ({ request }) => {
    const user = requireUser(request, 'dashboard.executive')
    const db = getDb()
    const body = await readBody(request)
    const errors = {}
    if (!body.description?.trim()) errors.description = 'Describe the activity.'
    if (!MANAGERS.some((m) => m.user_id === Number(body.responsible_id))) errors.responsible_id = 'Select a responsible manager.'
    if (!body.due_at) errors.due_at = 'Select a due date.'
    if (Object.keys(errors).length) validationError(errors)
    const activity = {
      activity_id: Math.max(0, ...db.operator_activities.map((a) => a.activity_id)) + 1,
      title: body.description.trim().split(' ').slice(0, 5).join(' '),
      description: body.description.trim(),
      priority: body.priority ?? 'Normal',
      responsible_id: Number(body.responsible_id),
      due_at: new Date(body.due_at).toISOString(),
      status: 'Open',
      area: MANAGERS.find((m) => m.user_id === Number(body.responsible_id)).area,
      related_link: null,
      notes: [],
      escalated: false,
    }
    db.operator_activities.push(activity)
    if (activity.responsible_id !== user.user_id) notify(activity.responsible_id, 'New activity assigned', `${user.name} assigned you: ${activity.description}`, '/dashboard')
    return serializeActivity(activity, user)
  }),

  route.post('/dashboard/operator/activities/:id/:action', async ({ request, params }) => {
    const user = requireUser(request, 'dashboard.executive')
    const activity = findActivity(params.id)
    const body = await readBody(request)
    const at = nowIso()
    switch (params.action) {
      case 'complete':
        requireOwner(user, activity)
        activity.status = 'Completed'
        activity.completed_at = at
        break
      case 'notes':
        requireOwner(user, activity)
        if (!body.note?.trim()) validationError({ note: 'Enter a note.' })
        activity.notes.push({ note: body.note.trim(), by: user.user_id, at })
        break
      case 'escalate':
        requireOwner(user, activity)
        activity.escalated = true
        activity.priority = 'Critical'
        activity.notes.push({ note: `Escalated: ${body.reason?.trim() || 'Needs senior review.'}`, by: user.user_id, at })
        notify(getDb().settings.escalation_recipient_id === user.user_id ? 5 : getDb().settings.escalation_recipient_id, 'Activity escalated', activity.description, '/dashboard', null, 'urgent')
        break
      case 'contact': {
        requireOwner(user, activity)
        const recipient = MANAGERS.find((m) => m.user_id === Number(body.recipient_id))
        if (!recipient) validationError({ recipient_id: 'Select who to contact.' })
        if (!body.message?.trim()) validationError({ message: 'Enter a message.' })
        activity.notes.push({ note: `Contacted ${recipient.name}: ${body.message.trim()}`, by: user.user_id, at })
        notify(recipient.user_id, `Message from ${user.name}`, body.message.trim(), '/dashboard')
        break
      }
      default:
        fail(404, 'Unknown action.')
    }
    return serializeActivity(activity, user)
  }),

  /** SRS §3.2.3 – LMS Manager dashboard. */
  route.get('/dashboard/lms', ({ request }) => {
    requireUser(request, 'dashboard.lms')
    const db = getDb()
    const nowAt = nowIso()
    const today = torontoDateKey(nowAt)
    return {
      updated_at: nowAt,
      summary: db.lms_summary,
      today,
      sessions: db.lms_sessions,
      at_risk: db.lms_at_risk,
      recent_activity: [...db.lms_activity].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
    }
  }),

  /** SRS §3.2.4 – Placement Coordinator dashboard. */
  route.get('/dashboard/placement', ({ request }) => {
    requireUser(request, 'dashboard.placement')
    const db = getDb()
    const nowAt = nowIso()
    const today = torontoDateKey(nowAt)
    const facilityById = new Map(db.placement_facilities.map((f) => [f.facility_id, f]))
    const students = db.placement_students
    const docs = db.placement_documents
      .filter((d) => !d.submitted)
      .map((d) => {
        const remaining = Math.round((Date.parse(d.due_date) - Date.parse(today)) / DAY)
        return { ...d, remaining_days: remaining, urgency: remaining < 0 ? 'Overdue' : remaining <= 3 ? 'Urgent' : remaining <= 7 ? 'Due Soon' : 'Upcoming' }
      })
      .sort((a, b) => a.remaining_days - b.remaining_days)
    return {
      updated_at: nowAt,
      summary: {
        awaiting_placement: students.filter((s) => s.status === 'Awaiting Placement').length,
        ready_to_place: students.filter((s) => s.status === 'Ready to Place').length,
        active_placements: students.filter((s) => ['Placed', 'In Progress'].includes(s.status)).length,
        missing_documents: docs.length,
      },
      queue: students
        .filter((s) => s.status !== 'Placed' || s.hours_completed < s.hours_required)
        .slice(0, 8)
        .map((s) => ({ ...s, facility: facilityById.get(s.facility_id) ?? null })),
      queue_total: students.length,
      document_deadlines: docs,
      facilities: db.placement_facilities.map((f) => {
        const available = Math.max(0, f.capacity - f.active_placements)
        return { ...f, available, availability: available === 0 ? 'Full' : available <= 2 ? 'Limited' : 'Available' }
      }),
    }
  }),

  route.post('/dashboard/placement/documents/:id/received', ({ request, params }) => {
    requireUser(request, 'dashboard.placement')
    const doc = getDb().placement_documents.find((d) => d.id === Number(params.id))
    if (!doc) fail(404, 'Document not found.')
    doc.submitted = true
    return { ok: true }
  }),
]
