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

/** Month-to-month swing in collections, so the sample trend is not a straight line. */
const SEASON = [1, 0.82, 1.1, 0.92, 1.17, 1.03]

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
        payments: Array.from({ length: 12 }, (_, month) => Math.round((300 + month * 11 + faker.number.int({ min: -70, max: 80 })) * SEASON[month % SEASON.length])),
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
  // [title, category, related record, description, priority, owner, due in hours, status, area]
  const operatorActivities = [
    ['Student requiring intervention', 'Intervention required', 'Liam Chen', 'Critical risk: attendance 64%, two missed assessments, tuition 47 days overdue.', 'Critical', 6, 4, 'Assigned', 'Academics'],
    ['Placement shortfall — PSW-2026-MAY', 'Placement shortage', 'PSW-2026-MAY', 'Six students in this cohort have no confirmed placement.', 'Critical', 6, 72, 'New', 'Placements'],
    ['Placement documents outstanding', 'Placement documents outstanding', 'Liam Chen', 'Police record check and immunization record are still missing.', 'High', 6, 48, 'In Progress', 'Placements'],
    ['Instructor credential expiring', 'Credential expiration', 'James Park', 'Teaching credential expires within 30 days.', 'High', 6, 400, 'New', 'Compliance'],
    ['Application missing documents', 'Application missing documents', 'Daniel Okoye', 'Transcript has not been received for the open application.', 'Normal', 6, 120, 'New', 'Admissions'],
    ['Cohort timetable sign-off', 'Academic approval', 'PSW-2026-MAY', 'Approve the revised timetable before it is published.', 'Normal', 6, 30, 'New', 'Academics'],
    ['Weekly admissions review', 'Scheduled review', 'Admissions team', 'Review the pipeline and agree follow-up owners.', 'Normal', 6, 26, 'Assigned', 'Admissions'],
    ['Update facility contact list', 'Data upkeep', 'Placements', 'Two facility contacts have changed.', 'Low', 6, 200, 'New', 'Placements'],
    ['Overdue account — 94 days', 'Account overdue', 'Nadia Hassan', 'Balance of $5,800 is unpaid. Three contact attempts logged, no response.', 'Critical', 5, 2, 'New', 'Finance'],
    ['Cohort below minimum enrollment', 'Cohort below minimum', 'ITNA-2027-SEP', 'Enrollment is below the minimum needed to run the cohort.', 'High', 5, 360, 'New', 'Admissions'],
    ['Overdue follow-up — 6 days', 'Follow-up overdue', 'Beatrice Oyelaran', 'The scheduled follow-up call has not been completed.', 'High', 5, -144, 'New', 'Admissions'],
    ['Payment due today', 'Payment due', 'Kevin Zhang', 'Tuition instalment is due today.', 'Normal', 5, 5, 'New', 'Finance'],
    ['New lead requiring contact', 'New lead', 'Tomas Silva', 'The lead has not been contacted yet.', 'Normal', 5, 28, 'New', 'Admissions'],
    ['Deposit awaiting payment', 'Deposit awaiting', 'Hannah Weiss', 'The deposit for the accepted offer has not arrived.', 'Low', 5, 280, 'New', 'Finance'],
  ].map(([title, category, related, description, priority, owner, dueHours, status, area], i) => ({
    activity_id: i + 1,
    title,
    category,
    related,
    description,
    priority,
    responsible_id: owner,
    due_at: iso(base + dueHours * HOUR),
    status,
    area,
    related_link: { Finance: '/soon/finance', Admissions: '/leads', Academics: '/soon/students', Placements: '/soon/placements', Compliance: '/soon/reports' }[area],
    notes: i === 0 ? [{ note: 'Left voicemail. Trying again tomorrow morning.', by: 6, at: iso(base - 20 * HOUR) }] : [],
    escalated: false,
  }))

  const newsItems = [
    [92, 'Ontario expands PSW training funding for the 2027 intake', 'The province is adding subsidies for PSW training, funding more seats from January 2027.', 'Ontario Newsroom', 26, 'Government funding', 'recruitment, enrollment, tuition revenue', 3],
    [88, 'Career college record-retention rules updated for 2027', 'Career colleges must keep student assessment and attendance records for longer.', 'Government of Ontario', 50, 'Career-college regulation', 'compliance, operations, technology', 2],
    [74, 'IRCC updates study-permit attestation caps', 'Revised caps may change how many international applicants can be accepted.', 'Policy watch', 74, 'Immigration policy', 'international recruitment', 2],
  ].map(([score, title, summary, source, hours, category, affects, sources], i) => ({ id: i + 1, score, title, summary, source, region: 'Canada', category, affects, sources, published_at: iso(base - hours * HOUR) }))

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
    const level = ['High', 'Critical', 'Moderate', 'High', 'Moderate', 'Moderate', 'Moderate'][i]
    const indicators = faker.helpers.arrayElements(riskIndicators, level === 'Critical' ? 3 : level === 'High' ? 2 : 1)
    return {
      learner_id: i + 1,
      student_name: person(),
      program: faker.helpers.arrayElement(PROGRAMS.slice(0, 6)).name,
      risk_level: level,
      indicators,
      attendance: level === 'Critical' ? faker.number.int({ min: 52, max: 68 }) : faker.number.int({ min: 70, max: 84 }),
      average_grade: level === 'Critical' ? faker.number.int({ min: 48, max: 59 }) : faker.number.int({ min: 60, max: 72 }),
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

  const placementStatuses = ['Ready to Match', 'Missing Documents', 'Proposed', 'Confirmed']
  const placementStudents = Array.from({ length: 22 }, (_, i) => {
    const status = i < 20 ? placementStatuses[[0, 3, 1, 2, 3][i % 5]] : 'Confirmed'
    const facility = ['Proposed', 'Confirmed'].includes(status) ? faker.helpers.arrayElement(placementFacilities) : null
    return {
      student_id: i + 1,
      student_name: person(),
      program: faker.helpers.arrayElement(PLACEMENT_PROGRAMS),
      status,
      facility_id: facility?.facility_id ?? null,
      distance_km: facility ? faker.number.int({ min: 3, max: 38 }) : null,
      hours_completed: status === 'Confirmed' ? faker.number.int({ min: 20, max: 260 }) : 0,
      hours_required: 300,
      missing_documents: status === 'Missing Documents' ? faker.number.int({ min: 1, max: 2 }) : 0,
    }
  })

  const requiredDocs = ['Police Vulnerable Sector Check', 'Immunization Record', 'TB Test', 'CPR & First Aid', 'N95 Mask Fit Test']
  const placementDocuments = placementStudents
    .flatMap((s) => Array.from({ length: s.missing_documents }, () => s))
    .map((s, i) => ({
    id: i + 1,
    student_id: s.student_id,
    student_name: s.student_name,
    document: requiredDocs[i % requiredDocs.length],
    due_date: iso(base + [-2, 1, 3, 5, 6, 9, 12, 15, 21, 28][i % 10] * DAY).slice(0, 10),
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
