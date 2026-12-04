import { torontoDateKey } from '@/lib/business-time'
import { INTAKES, LEAD_SOURCES, PROGRAMS, STAGE_BY_ID } from '@/lib/constants'
import { getDb, nowIso } from '../db'
import { fail, readBody, requireUser, route, validationError } from '../http'
import { notify, userRef } from '../services'
import { CAMPUSES, COHORT_LIST, COHORTS, MANAGERS, STUDENT_STATUSES, leadCampus, leadManager } from '../role-data'

const DAY = 24 * 60 * 60 * 1000

/** Funnel steps: a lead counts at a step once it has ever reached that stage. */
const FUNNEL = [
  ['New Lead', 1],
  ['Contacted', 3],
  ['Interested', 4],
  ['Application Submitted', 6],
  ['Accepted', 7],
  ['Deposit Paid', 8],
  ['Enrolled', 9],
  ['Started Program', 10],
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
  const comparable = target !== null && value !== null
  const diff = comparable ? Math.round((value - target) * 10) / 10 : null
  const onTrack = comparable && (higherIsBetter ? value >= target : value <= target)
  const near = comparable && Math.abs(value - target) <= Math.abs(target) * 0.1
  return {
    key,
    label,
    value,
    target,
    difference: diff,
    previous,
    format,
    trend,
    status: !comparable ? 'neutral' : onTrack ? 'on_track' : near ? 'at_risk' : 'off_track',
  }
}

const AGE_BUCKETS = [
  ['current', 'Current'],
  ['days_1_30', '1–30 days'],
  ['days_31_60', '31–60 days'],
  ['days_61_90', '61–90 days'],
  ['over_90', 'Over 90 days'],
]

const sum = (rows, value) => rows.reduce((total, row) => total + value(row), 0)
const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null)
const average = (rows, value) => (rows.length ? Math.round((sum(rows, value) / rows.length) * 10) / 10 : null)

/** Student, finance and cohort figures, all worked out from the filtered student records. */
function studentFigures(students, all, days, nowMs) {
  const share = all.length ? students.length / all.length : 0
  const scaled = (target) => Math.round(target * share)
  const active = students.filter((s) => s.status === 'Active')
  const enrolled = students.filter((s) => s.status !== 'Withdrawn')

  const monthly = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(nowMs)
    date.setMonth(date.getMonth() - (11 - i), 1)
    return { month: date.toISOString().slice(0, 7), collected: sum(students, (s) => s.payments[i]), target: scaled(210000) }
  })
  const shownMonths = days >= 365 ? 12 : 6

  const owed = (list, ...ages) => sum(list.filter((s) => ages.includes(s.receivable_age)), (s) => s.receivable)

  const names = new Set(students.map((s) => s.cohort))
  const cohorts = COHORT_LIST.filter((c) => names.has(c.name))
  const upcoming = cohorts.filter((c) => c.intake_id)
  const upcomingStudents = students.filter((s) => s.intake_id)
  const running = cohorts.filter((c) => !c.intake_id)
  const finished = students.filter((s) => ['Graduated', 'Withdrawn'].includes(s.status))
  const graduated = finished.filter((s) => s.status === 'Graduated')

  const invoiced = (month) => sum(students, (s) => s.payments[month]) + sum(students, (s) => s.receivable)
  const collected = (month) => sum(students, (s) => s.payments[month])
  const totalOwed = sum(students, (s) => s.receivable)
  const periodCash = monthly.slice(-shownMonths)
  const earlierCash = monthly.slice(-shownMonths * 2, -shownMonths)
  const atRisk = enrolled.filter((s) => s.attendance < 75).length
  const wasAtRisk = enrolled.filter((s) => s.previous_attendance < 75).length

  const groups = [
    {
      key: 'students',
      label: 'Students',
      kpis: [
        kpi('active_students', 'Active students', active.length, { target: scaled(450), previous: students.filter((s) => s.previous_status === 'Active').length }),
        kpi('attendance', 'Overall attendance rate', average(enrolled, (s) => s.attendance), { target: 90, previous: average(enrolled, (s) => s.previous_attendance), format: 'percent' }),
        kpi('at_risk', 'Students at risk', atRisk, { target: scaled(40), previous: wasAtRisk, higherIsBetter: false }),
        kpi('retention', 'Retention rate', percent(enrolled.length, students.length), { target: 90, format: 'percent' }),
      ],
    },
    {
      key: 'finance',
      label: 'Finance',
      kpis: [
        kpi('invoiced', 'Tuition invoiced', invoiced(11), { target: scaled(400000), previous: invoiced(10), format: 'currency', trend: monthly.slice(-6).map((_, i) => invoiced(6 + i)) }),
        kpi('cash_collected', 'Cash collected', sum(periodCash, (m) => m.collected), { target: scaled(210000) * shownMonths, previous: earlierCash.length === shownMonths ? sum(earlierCash, (m) => m.collected) : null, format: 'currency', trend: periodCash.map((m) => m.collected) }),
        kpi('outstanding', 'Outstanding tuition', totalOwed, { target: scaled(180000), format: 'currency', higherIsBetter: false }),
        kpi('collection_rate', 'Collection rate', percent(collected(11), invoiced(11)), { target: 55, previous: percent(collected(10), invoiced(10)), format: 'percent' }),
        kpi('revenue', 'Revenue vs monthly target', collected(11), { target: scaled(210000), previous: collected(10), format: 'currency', trend: monthly.slice(-6).map((m) => m.collected) }),
      ],
    },
    {
      key: 'cohorts',
      label: 'Cohorts',
      kpis: [
        kpi('upcoming', 'Upcoming cohorts', upcoming.length),
        kpi('seats', 'Seats available', Math.max(0, sum(upcoming, (c) => c.capacity) - upcomingStudents.length)),
        kpi('below_minimum', 'Cohorts below minimum', upcoming.filter((c) => c.size / c.capacity < 0.6).length, { target: 0, higherIsBetter: false }),
        kpi('cohort_fill', 'Upcoming cohort fill rate', percent(upcomingStudents.length, sum(upcoming, (c) => c.capacity)), { target: 85, format: 'percent' }),
        kpi('cohorts_running', 'Cohorts running', running.length, { target: running.length || null }),
        kpi('graduation', 'Graduation rate', percent(graduated.length, finished.length), { target: 65, format: 'percent' }),
      ],
    },
  ]
  return {
    groups,
    cash_collections: monthly.slice(-shownMonths),
    receivables: AGE_BUCKETS.map(([key, bucket]) => ({ bucket, amount: owed(students, key) })),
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
    const number = (key) => Number(p.get(key)) || null
    const programId = number('program_id')
    const sourceId = number('lead_source_id')
    const managerId = number('manager_id')
    const intake = INTAKES.find((i) => i.intake_id === number('intake_id'))
    const cohort = COHORT_LIST.find((c) => c.name === p.get('cohort'))
    const campus = p.get('campus')
    const studentStatus = p.get('student_status')

    // Prospects have no cohort yet, so a cohort selects the prospects for its program (and intake).
    const cohortIntake = cohort && INTAKES.find((i) => i.intake_id === cohort.intake_id)
    const leads = db.leads.filter(
      (l) =>
        (!programId || l.program_id === programId) &&
        (!sourceId || l.lead_source_id === sourceId) &&
        (!intake || l.preferred_start_date === intake.start_date) &&
        (!cohort || (l.program_id === cohort.program_id && (!cohortIntake || l.preferred_start_date === cohortIntake.start_date))) &&
        (!campus || leadCampus(l) === campus) &&
        (!managerId || leadManager(l) === managerId),
    )
    const students = db.operator_students.filter(
      (s) =>
        (!programId || s.program_id === programId) &&
        (!sourceId || s.lead_source_id === sourceId) &&
        (!intake || s.intake_id === intake.intake_id) &&
        (!cohort || s.cohort === cohort.name) &&
        (!campus || s.campus === campus) &&
        (!managerId || s.manager_id === managerId) &&
        (!studentStatus || s.status === studentStatus),
    )
    const figures = studentFigures(students, db.operator_students, days, nowMs)
    const leadShare = db.leads.length ? leads.length / db.leads.length : 0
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

    const groups = [
      {
        key: 'recruitment',
        label: 'Recruitment',
        kpis: [
          kpi('new_leads', 'New leads', inPeriod.length, { target: Math.round(days * 1.1 * leadShare), previous: inPrev.length, trend: weekly }),
          kpi('applications', 'Applications received', reached(inPeriod, 6), { target: Math.round(days * 0.25 * leadShare), previous: reached(inPrev, 6) }),
          kpi('deposits', 'Deposits received', reached(inPeriod, 8), { target: Math.round(days * 0.15 * leadShare), previous: reached(inPrev, 8) }),
          kpi('enrolments', 'Confirmed enrollments', reached(inPeriod, 9), { target: Math.round(days * 0.12 * leadShare), previous: reached(inPrev, 9) }),
          kpi('conversion', 'Enrollment conversion rate', conversion(inPeriod), { target: 12, previous: conversion(inPrev), format: 'percent' }),
        ],
      },
      ...figures.groups,
    ]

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
      student_count: students.length,
      cash_collections: figures.cash_collections,
      receivables: figures.receivables,
      activities,
      quick_links: [
        { key: 'students', label: 'Students & Cohorts', to: '/soon/students', alerts: db.lms_at_risk.filter((r) => r.risk_level !== 'Moderate').length, alert_label: 'alerts' },
        { key: 'finance', label: 'Finance & Payments', to: '/soon/finance', alerts: 3, alert_label: 'approvals' },
        { key: 'placements', label: 'Placements', to: '/soon/placements', alerts: placements.filter((s) => s.status !== 'Confirmed').length, alert_label: 'shortfall' },
        { key: 'reports', label: 'Reports & Compliance', to: '/soon/reports', alerts: 12, alert_label: 'reports' },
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
      title: body.description.trim().split(' ').slice(0, 6).join(' '),
      category: 'Assigned task',
      related: MANAGERS.find((m) => m.user_id === Number(body.responsible_id)).area,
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
      case 'assign': {
        requireOwner(user, activity)
        const next = MANAGERS.find((m) => m.user_id === Number(body.responsible_id))
        if (!next || next.user_id === activity.responsible_id) validationError({ responsible_id: 'Select another manager.' })
        activity.responsible_id = next.user_id
        activity.status = 'Assigned'
        activity.notes.push({ note: `Assigned to ${next.name}`, by: user.user_id, at })
        notify(next.user_id, 'Activity assigned to you', activity.title, '/dashboard')
        break
      }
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

  /** Alert counts shown beside the Management Operator menu items. */
  route.get('/nav-badges', ({ request }) => {
    requireUser(request, 'dashboard.executive')
    const db = getDb()
    const open = db.operator_activities.filter((a) => a.status !== 'Completed')
    return {
      leads: db.leads.filter((l) => l.current_stage_id === 1).length,
      students: db.lms_at_risk.filter((r) => r.risk_level !== 'Moderate').length,
      finance: open.filter((a) => a.area === 'Finance').length,
      placements: db.placement_students.filter((s) => s.status === 'Missing Documents').length,
      tasks_calendar: open.length,
      reports: open.filter((a) => a.area === 'Compliance').length,
    }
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
        awaiting_placement: students.filter((s) => s.status !== 'Confirmed').length,
        ready_to_place: students.filter((s) => s.status === 'Ready to Match').length,
        active_placements: students.filter((s) => s.status === 'Confirmed').length,
        missing_documents: docs.length,
      },
      queue: students.slice(0, 8).map((s) => ({ ...s, facility: facilityById.get(s.facility_id) ?? null })),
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
    const student = getDb().placement_students.find((s) => s.student_id === doc.student_id)
    if (student) {
      student.missing_documents = Math.max(0, student.missing_documents - 1)
      if (!student.missing_documents && student.status === 'Missing Documents') student.status = 'Ready to Match'
    }
    return { ok: true }
  }),
]
