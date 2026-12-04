import { faker } from '@faker-js/faker'
import { LEAD_SOURCES, PROGRAMS } from '@/lib/constants'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

/** Healthcare programs that need a long-term care or retirement home placement. */
const PLACEMENT_PROGRAMS = ['Practical Nursing', 'Personal Support Worker']
export const CAMPUSES = ['Toronto – Yonge St.', 'Mississauga', 'Brampton']
/** Running and past cohorts, plus the upcoming ones that are filling for a future intake. */
export const COHORT_LIST = [
  { name: 'PN-2026-JAN', program_id: 1, intake_id: null, capacity: 80, size: 78 },
  { name: 'PSW-2026-MAY', program_id: 2, intake_id: null, capacity: 90, size: 86 },
  { name: 'MOA-2026-MAY', program_id: 3, intake_id: null, capacity: 70, size: 62 },
  { name: 'ITNA-2026-SEP', program_id: 5, intake_id: null, capacity: 60, size: 54 },
  { name: 'BA-2026-SEP', program_id: 6, intake_id: null, capacity: 80, size: 71 },
  { name: 'PSW-2026-SEP', program_id: 2, intake_id: null, capacity: 90, size: 84 },
  { name: 'PN-2027-JAN', program_id: 1, intake_id: 1, capacity: 40, size: 33 },
  { name: 'PSW-2027-MAY', program_id: 2, intake_id: 2, capacity: 40, size: 27 },
  { name: 'ITNA-2027-SEP', program_id: 5, intake_id: 3, capacity: 30, size: 17 },
  { name: 'BA-2028-JAN', program_id: 6, intake_id: 4, capacity: 30, size: 9 },
]
export const COHORTS = COHORT_LIST.map((c) => c.name)
export const STUDENT_STATUSES = ['Active', 'On Leave', 'Graduated', 'Withdrawn']
export const MANAGERS = [
  { user_id: 5, name: 'Michelle Tran', area: 'Admissions' },
  { user_id: 6, name: 'Farah Haddad', area: 'Operations' },
  { user_id: 7, name: 'Jason Lee', area: 'Academics' },
  { user_id: 8, name: 'Maria Santos', area: 'Placements' },
]

/** Leads carry no campus or manager in this mock, so each one gets a fixed sample value. */
export const leadCampus = (lead) => CAMPUSES[lead.lead_id % CAMPUSES.length]
export const leadManager = (lead) => MANAGERS[(lead.lead_id >> 1) % MANAGERS.length].user_id

const RECEIVABLE_AGES = [
  ['current', 60],
  ['days_1_30', 18],
  ['days_31_60', 10],
  ['days_61_90', 7],
  ['over_90', 5],
]

function buildStudents() {
  const pickStatus = (upcoming) =>
    upcoming
      ? 'Active'
      : faker.helpers.weightedArrayElement([
          { weight: 80, value: 'Active' },
          { weight: 5, value: 'On Leave' },
          { weight: 10, value: 'Graduated' },
          { weight: 5, value: 'Withdrawn' },
        ])
  let id = 0
  return COHORT_LIST.flatMap((cohort) =>
    Array.from({ length: cohort.size }, () => {
      const status = pickStatus(cohort.intake_id)
      const owes = faker.number.float() < 0.45
      const attendance = faker.number.int({ min: 70, max: 100 })
      return {
        student_id: ++id,
        cohort: cohort.name,
        program_id: cohort.program_id,
        intake_id: cohort.intake_id,
        campus: faker.helpers.arrayElement(CAMPUSES),
        manager_id: faker.helpers.arrayElement(MANAGERS).user_id,
        lead_source_id: faker.helpers.arrayElement(LEAD_SOURCES).source_id,
        status,
        previous_status: status === 'Active' && faker.number.float() < 0.05 ? 'On Leave' : status,
        attendance,
        previous_attendance: Math.min(100, attendance + faker.number.int({ min: -3, max: 6 })),
        deposit_paid: faker.number.float() < 0.82,
        receivable: owes ? faker.number.int({ min: 250, max: 1700 }) : 0,
        receivable_age: faker.helpers.weightedArrayElement(RECEIVABLE_AGES.map(([value, weight]) => ({ value, weight }))),
        // Collections for the last 12 months, oldest first, rising over the year.
        payments: Array.from({ length: 12 }, (_, month) => Math.round(300 + month * 11 + faker.number.int({ min: -70, max: 80 }))),
      }
    }),
  )
}

/**
 * Sample records for the Management Operator, LMS Manager and Placement Coordinator
 * dashboards (SRS §3.2.2 – §3.2.4). The modules behind them (students, LMS, finance,
 * placements) are outside this mock, so these tables stand in for their APIs.
 */
export function buildRoleData(base) {
  const iso = (ms) => new Date(ms).toISOString()
  const person = () => `${faker.person.firstName()} ${faker.person.lastName()}`

  // ---------- Management Operator (§3.2.2) ----------
  const operatorActivities = [
    ['Approve Q1 marketing spend for the PN January intake', 'High', 6, 4, 'Open', 'Finance'],
    ['Review overdue receivables over 60 days', 'Critical', 6, 1, 'Open', 'Finance'],
    ['Confirm program start for 4 deposit-paid students', 'High', 6, 6, 'In Progress', 'Admissions'],
    ['Sign off PSW-2026-MAY cohort timetable', 'Normal', 7, 8, 'Open', 'Academics'],
    ['Resolve facility shortage for PSW placements', 'High', 8, 3, 'In Progress', 'Placements'],
    ['Weekly admissions pipeline review with team manager', 'Normal', 5, 10, 'Open', 'Admissions'],
    ['Renew PTIB compliance submission', 'Critical', 6, 26, 'Open', 'Compliance'],
    ['Audit unsigned enrolment contracts', 'Normal', 5, -2, 'Open', 'Admissions'],
  ].map(([description, priority, owner, dueHours, status, area], i) => ({
    activity_id: i + 1,
    title: description.split(' ').slice(0, 5).join(' '),
    description,
    priority,
    responsible_id: owner,
    due_at: iso(base + dueHours * HOUR),
    status,
    area,
    related_link: { Finance: '/soon/finance', Admissions: '/leads', Academics: '/soon/students', Placements: '/soon/placements', Compliance: '/soon/reports' }[area],
    notes: [],
    escalated: false,
  }))

  const newsItems = [
    { id: 1, title: 'IRCC updates study-permit attestation letter caps for 2027', source: 'Policy watch', hours: 5, tag: 'Regulation' },
    { id: 2, title: 'Ontario expands PSW tuition support for spring intakes', source: 'Ministry of Colleges', hours: 26, tag: 'Funding' },
    { id: 3, title: 'Two competitor colleges launch evening Practical Nursing streams', source: 'Market scan', hours: 50, tag: 'Market' },
  ].map((n) => ({ ...n, published_at: iso(base - n.hours * HOUR) }))

  // ---------- LMS Manager (§3.2.3) ----------
  const instructors = ['Dr. Anita Rao', 'Kevin Brooks', 'Linda Osei', 'Marco Silva', 'Priya Nair']
  const sessionTemplates = [
    ['09:00', '10:30', 'Pharmacology Fundamentals', 'PN-2026-JAN', 0, 'Room 204', 24],
    ['10:45', '12:15', 'Personal Care Skills Lab', 'PSW-2026-MAY', 1, 'Skills Lab A', 18],
    ['13:00', '14:30', 'Medical Terminology II', 'MOA-2026-MAY', 2, 'Room 112', 21],
    ['14:45', '16:15', 'Network Security Basics', 'ITNA-2026-SEP', 3, 'Computer Lab 3', 16],
    ['18:00', '20:00', 'Business Communication', 'BA-2026-SEP', 4, 'Online – Teams', 27],
  ]
  const lmsSessions = sessionTemplates.map(([start, end, title, cohort, inst, room, count], i) => ({
    session_id: i + 1,
    start_time: start,
    end_time: end,
    title,
    cohort,
    instructor: instructors[inst],
    classroom: room,
    student_count: count,
    module: `Module ${faker.number.int({ min: 2, max: 8 })}`,
  }))

  const riskIndicators = ['Low attendance', 'Missed assessments', 'Declining academic performance']
  const lmsAtRisk = Array.from({ length: 7 }, (_, i) => {
    const level = i < 2 ? 'High' : i < 5 ? 'Medium' : 'Low'
    const indicators = faker.helpers.arrayElements(riskIndicators, level === 'High' ? 3 : level === 'Medium' ? 2 : 1)
    return {
      learner_id: i + 1,
      student_name: person(),
      program: faker.helpers.arrayElement(PROGRAMS.slice(0, 6)).name,
      risk_level: level,
      indicators,
      attendance: level === 'High' ? faker.number.int({ min: 52, max: 68 }) : faker.number.int({ min: 70, max: 84 }),
      average_grade: level === 'High' ? faker.number.int({ min: 48, max: 59 }) : faker.number.int({ min: 60, max: 72 }),
    }
  })

  const lmsActivity = [
    ['module_completed', 'completed Module 4 – Infection Control', 'PN-2026-JAN', 0.4],
    ['assessment_submitted', 'submitted Quiz 3 – Medical Terminology', 'MOA-2026-MAY', 1.2],
    ['certificate_issued', 'was issued the WHMIS certificate', 'PSW-2026-MAY', 2.5],
    ['attendance_flag', 'missed 3 consecutive sessions', 'ITNA-2026-SEP', 4],
    ['module_completed', 'completed Module 2 – Accounting Basics', 'BA-2026-SEP', 6],
    ['grade_posted', 'received a grade of 91% in Clinical Skills', 'PN-2026-JAN', 20],
  ].map(([type, summary, cohort, hoursAgo], i) => ({ id: i + 1, type, student_name: person(), summary, cohort, occurred_at: iso(base - hoursAgo * HOUR) }))

  const lmsSummary = { active_learners: 412, course_completion: 78, overdue_training: 23, certifications_issued: 64 }

  // ---------- Placement Coordinator (§3.2.4) ----------
  const placementFacilities = [
    ['Sunrise Long-Term Care', 'LTC', 8, 6],
    ['Maple Grove Retirement Residence', 'RH', 6, 6],
    ['Lakeshore LTC Centre', 'LTC', 10, 4],
    ['Willow Creek Retirement Home', 'RH', 5, 2],
    ['Bayview Care Community', 'LTC', 7, 7],
    ['Riverside Seniors Living', 'RH', 4, 1],
  ].map(([name, type, capacity, active], i) => ({ facility_id: i + 1, facility_name: name, facility_type: type, capacity, active_placements: active }))

  const placementStatuses = ['Awaiting Placement', 'Ready to Place', 'Placed', 'In Progress']
  const placementStudents = Array.from({ length: 22 }, (_, i) => {
    const status = i < 20 ? placementStatuses[[0, 3, 1, 2, 3][i % 5]] : 'Placed'
    const facility = status === 'Awaiting Placement' || status === 'Ready to Place' ? null : faker.helpers.arrayElement(placementFacilities)
    return {
      student_id: i + 1,
      student_name: person(),
      program: faker.helpers.arrayElement(PLACEMENT_PROGRAMS),
      status,
      facility_id: facility?.facility_id ?? null,
      distance_km: facility ? faker.number.int({ min: 3, max: 38 }) : null,
      hours_completed: facility ? faker.number.int({ min: 20, max: 260 }) : 0,
      hours_required: 300,
      missing_documents: status === 'Awaiting Placement' ? faker.number.int({ min: 1, max: 2 }) : 0,
    }
  })

  const requiredDocs = ['Police Vulnerable Sector Check', 'Immunization Record', 'TB Test', 'CPR & First Aid', 'N95 Mask Fit Test']
  const placementDocuments = placementStudents.slice(0, 10).map((s, i) => ({
    id: i + 1,
    student_id: s.student_id,
    student_name: s.student_name,
    document: requiredDocs[i % requiredDocs.length],
    due_date: iso(base + [-2, 1, 3, 5, 6, 9, 12, 15, 21, 28][i] * DAY).slice(0, 10),
    submitted: false,
  }))

  return {
    operator_activities: operatorActivities,
    operator_students: buildStudents(),
    operator_news: newsItems,
    lms_sessions: lmsSessions,
    lms_at_risk: lmsAtRisk,
    lms_activity: lmsActivity,
    lms_summary: lmsSummary,
    placement_facilities: placementFacilities,
    placement_students: placementStudents,
    placement_documents: placementDocuments,
  }
}
