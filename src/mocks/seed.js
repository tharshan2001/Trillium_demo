import { faker } from '@faker-js/faker'
import { TZDate } from '@date-fns/tz'
import { setHours, setMinutes } from 'date-fns'
import {
  DEFAULT_BUSINESS_CALENDAR,
} from '@/lib/business-time'
import {
  INTAKES,
  LEAD_SOURCES,
  PROGRAMS,
  ROLES,
  STAGE_BY_CODE,
  TIME_ZONE,
} from '@/lib/constants'

import { buildRoleData } from './role-data'
import { createOrLinkStudent } from './students'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

const PATH = [
  'NEW_LEAD',
  'CONTACT_ATTEMPTED',
  'CONTACTED',
  'INTERESTED',
  'APPLICATION_STARTED',
  'APPLICATION_SUBMITTED',
  'ACCEPTED',
  'DEPOSIT_PAID',
  'ENROLLED',
  'STARTED_PROGRAM',
]

export const DEMO_PASSWORD = 'Trillium@2026'
export const WEBSITE_API_KEY = 'tvi-website-demo-key'

const USERS = [
  { user_id: 1, name: 'Sarah Kim', short_name: 'S. Kim', email: 'sarah.kim@tvi.ca', role: ROLES.TVI_TEAM },
  { user_id: 2, name: 'Maria Reyes', short_name: 'M. Reyes', email: 'maria.reyes@tvi.ca', role: ROLES.TVI_TEAM },
  { user_id: 3, name: 'Jay Patel', short_name: 'J. Patel', email: 'jay.patel@tvi.ca', role: ROLES.TVI_TEAM },
  { user_id: 4, name: 'Chris Romero', short_name: 'C. Romero', email: 'chris.romero@tvi.ca', role: ROLES.TVI_TEAM },
  { user_id: 5, name: 'Michelle Tran', short_name: 'M. Tran', email: 'michelle.tran@tvi.ca', role: ROLES.TVI_TEAM_MANAGER },
  { user_id: 6, name: 'Farah Haddad', short_name: 'F. Haddad', email: 'farah.haddad@tvi.ca', role: ROLES.MANAGEMENT_OPERATOR },
  { user_id: 7, name: 'Jason Lee', short_name: 'J. Lee', email: 'jason.lee@tvi.ca', role: ROLES.LMS_MANAGER },
  { user_id: 8, name: 'Maria Santos', short_name: 'M. Santos', email: 'maria.santos@tvi.ca', role: ROLES.PLACEMENT_COORDINATOR },
]
const MANAGER_ID = 5
const COUNSELLORS = [1, 2, 3, 4]

/** Leads that appear in the client's UI mocks, kept so screens look familiar. */
const FEATURED = [
  { first: 'Aanya', last: 'Sharma', program: 1, source: 10, stage: 'NEW_LEAD', assignee: 2, phone: '+1 416 555 1001', days: 1, residential: 'Citizen' },
  { first: 'Liam', last: "O'Connor", program: 5, source: 14, stage: 'APPLICATION_STARTED', assignee: 3, phone: '+1 647 555 1002', days: 9 },
  { first: 'Mei', last: 'Tanaka', program: 4, source: 13, stage: 'CONTACTED', assignee: 2, phone: '+1 416 555 1003', days: 6, overdue: true, residential: 'International Student' },
  { first: 'Carlos', last: 'Rivera', program: 6, source: 18, stage: 'INTERESTED', assignee: 1, phone: '+1 905 555 1004', days: 5, dueToday: true },
  { first: 'Fatima', last: 'Hassan', program: 7, source: 11, stage: 'CONTACTED', assignee: 3, phone: '+1 416 555 1005', days: 7 },
  { first: 'James', last: 'Wilson', program: 8, source: 1, stage: 'APPLICATION_SUBMITTED', assignee: 1, phone: '+1 647 555 1006', days: 12, dueToday: true },
  { first: 'Yuki', last: 'Nakamura', program: 9, source: 17, stage: 'ENROLLED', assignee: 2, phone: '+1 416 555 1007', days: 40 },
  { first: 'Emily', last: 'Carter', program: 2, source: 10, stage: 'ACCEPTED', assignee: 1, phone: '+1 437 555 1008', days: 18, dueToday: true },
  { first: 'Isabella', last: 'Cruz', program: 1, source: 14, stage: 'DEPOSIT_PAID', assignee: 1, phone: '+1 905 555 1009', days: 22 },
  { first: 'Noah', last: 'Patel', program: 5, source: 15, stage: 'NEW_LEAD', assignee: MANAGER_ID, phone: '+1 647 555 1010', days: 0.1 },
]

const RANDOM_STAGE_WEIGHTS = [
  ['NEW_LEAD', 12], ['CONTACT_ATTEMPTED', 10], ['CONTACTED', 12], ['INTERESTED', 12],
  ['APPLICATION_STARTED', 9], ['APPLICATION_SUBMITTED', 8], ['ACCEPTED', 6], ['DEPOSIT_PAID', 5],
  ['ENROLLED', 6], ['STARTED_PROGRAM', 4], ['DEFERRED', 4], ['LOST', 7], ['INACTIVE', 3],
]

const AREA_CODES = ['416', '647', '905', '437', '289']

export function buildSeed(version) {
  faker.seed(2026)
  const base = Date.now()
  const iso = (ms) => new Date(ms).toISOString()
  const todayAt = (hour, minute = 0) => setMinutes(setHours(new TZDate(base, TIME_ZONE), hour), minute).getTime()

  const db = {
    version,
    sequences: {},
    settings: {
      team_manager_id: MANAGER_ID,
      escalation_recipient_id: 6,
      clock_offset_ms: 0,
      business_calendar: DEFAULT_BUSINESS_CALENDAR,
      api_keys: [WEBSITE_API_KEY],
      seeded_at: iso(base),
    },
    users: USERS.map((u) => ({ ...u, password: DEMO_PASSWORD, is_active: true })),
    password_resets: [],
    leads: [],
    lead_status_history: [],
    lead_assignments: [],
    follow_up_tasks: [],
    lead_communications: [],
    lead_notes: [],
    lead_activity_history: [],
    lead_documents: [],
    lead_conversions: [],
    students: [],
    applications: [],
    notifications: [],
    audit_log: [],
    idempotency_keys: {},
    reminder_log: {},
  }

  const nextId = (table) => (db.sequences[table] = (db.sequences[table] ?? 0) + 1)
  const userName = (id) => USERS.find((u) => u.user_id === id)?.name ?? 'System'

  const activity = (lead, type, summary, at, by = null, details = null, related = {}) => {
    db.lead_activity_history.push({
      activity_id: nextId('lead_activity_history'),
      lead_id: lead.lead_id,
      activity_type: type,
      related_record_type: related.type ?? null,
      related_record_id: related.id ?? null,
      summary,
      details,
      performed_by: by,
      occurred_at: iso(at),
    })
  }

  const stageChange = (lead, fromCode, toCode, at, by, reason = null, reviewDate = null) => {
    db.lead_status_history.push({
      history_id: nextId('lead_status_history'),
      lead_id: lead.lead_id,
      from_stage_id: fromCode ? STAGE_BY_CODE[fromCode].stage_id : null,
      to_stage_id: STAGE_BY_CODE[toCode].stage_id,
      changed_by: by,
      change_reason: reason,
      changed_at: iso(at),
      review_date: reviewDate,
    })
    if (fromCode) {
      activity(lead, 'stage_changed', `Moved from ${STAGE_BY_CODE[fromCode].stage_name} to ${STAGE_BY_CODE[toCode].stage_name}`, at, by, reason)
    }
  }

  const communication = (lead, type, direction, outcome, subject, message, at, by) => {
    const row = {
      communication_id: nextId('lead_communications'),
      lead_id: lead.lead_id,
      communication_type: type,
      direction,
      sender_reference: direction === 'Outbound' ? userName(by) : `${lead.first_name} ${lead.last_name}`,
      recipient_reference: direction === 'Outbound' ? `${lead.first_name} ${lead.last_name}` : userName(by),
      subject,
      message_content: message,
      status: type === 'Email' || type === 'WhatsApp' ? 'Delivered' : 'Logged',
      communication_outcome: outcome,
      task_id: null,
      recording_method: 'Manual',
      provider_message_id: null,
      created_at: iso(at),
      performed_by: by,
      occurred_at: iso(at),
    }
    db.lead_communications.push(row)
    lead.last_contact_at = iso(at)
    const verb = type === 'Phone' ? (outcome === 'Connected' ? 'Called the lead' : `Call attempt – ${outcome.toLowerCase()}`) : `${type} ${direction === 'Outbound' ? 'sent' : 'received'}`
    activity(lead, 'communication_logged', subject ? `${verb}: ${subject}` : verb, at, by, message, { type: 'communication', id: row.communication_id })
    return row
  }

  const task = (lead, fields) => {
    const row = {
      task_id: nextId('follow_up_tasks'),
      lead_id: lead.lead_id,
      subject: fields.subject,
      description: fields.description ?? null,
      category: fields.category ?? 'Call',
      assigned_to: fields.assigned_to ?? lead.assigned_to,
      priority: fields.priority ?? 'Normal',
      start_at: iso(fields.start_at ?? fields.due_at - HOUR),
      due_at: iso(fields.due_at),
      status: fields.status ?? 'Assigned',
      completed_at: fields.completed_at ? iso(fields.completed_at) : null,
      created_by: fields.created_by ?? lead.assigned_to,
      completed_by: fields.completed_at ? (fields.assigned_to ?? lead.assigned_to) : null,
      created_at: iso(fields.created_at ?? fields.due_at - 2 * DAY),
      updated_at: iso(fields.completed_at ?? fields.created_at ?? fields.due_at - 2 * DAY),
      completion_outcome: fields.completion_outcome ?? null,
      reschedule_reason: null,
      original_due_at: iso(fields.due_at),
      creation_method: fields.creation_method ?? 'Manual',
      reminder_reference: null,
      escalated_at: null,
    }
    db.follow_up_tasks.push(row)
    activity(lead, 'task_created', `Task created: ${row.subject}`, fields.created_at ?? fields.due_at - 2 * DAY, row.created_by, null, { type: 'task', id: row.task_id })
    if (fields.completed_at) {
      activity(lead, 'task_completed', `Task completed: ${row.subject}`, fields.completed_at, row.completed_by, row.completion_outcome, { type: 'task', id: row.task_id })
    }
    return row
  }

  const doc = (lead, title, type, mime, at, by, status = 'Valid', extra = {}) => {
    const row = {
      document_id: nextId('lead_documents'),
      lead_id: lead.lead_id,
      document_title: title.replace(/\.[a-z]+$/, '').replaceAll('_', ' '),
      document_type: type,
      original_filename: title,
      storage_reference: `seed-${lead.lead_id}-${title}`,
      mime_type: mime,
      file_size: faker.number.int({ min: 180_000, max: 2_400_000 }),
      version_number: extra.version_number ?? 1,
      previous_version_id: extra.previous_version_id ?? null,
      verification_status: status,
      is_current_version: extra.is_current_version ?? true,
      verification_remarks: status === 'Rejected' ? 'Image is blurry – please upload a clearer copy.' : null,
      verified_by: status === 'Pending' ? null : by,
      verified_at: status === 'Pending' ? null : iso(at + 3 * HOUR),
      expiry_date: extra.expiry_date ?? null,
      description: extra.description ?? null,
      is_archived: false,
      archived_by: null,
      archived_at: null,
      uploaded_by: by,
      uploaded_at: iso(at),
    }
    db.lead_documents.push(row)
    activity(lead, 'document_uploaded', `Document uploaded: ${title}`, at, by, null, { type: 'document', id: row.document_id })
    return row
  }

  function buildLead(spec) {
    const leadId = nextId('leads')
    const createdAt = base - spec.days * DAY - faker.number.int({ min: 0, max: 5 }) * HOUR
    const fromApi = [1, 2].includes(spec.source)
    const email = spec.email ?? `${spec.first}.${spec.last}`.toLowerCase().replace(/[^a-z.]/g, '') + '@email.com'
    const lead = {
      lead_id: leadId,
      lead_number: `LD-${String(100 + leadId * 3 + 51).padStart(6, '0')}`,
      first_name: spec.first,
      last_name: spec.last,
      phone_number: spec.phone,
      email,
      preferred_contact_method: spec.contact ?? faker.helpers.arrayElement(['Email', 'Phone', 'Phone', 'WhatsApp']),
      program_id: spec.program,
      lead_source_id: spec.source,
      preferred_start_date: faker.helpers.arrayElement(INTAKES).start_date,
      current_stage_id: STAGE_BY_CODE.NEW_LEAD.stage_id,
      assigned_to: MANAGER_ID,
      consent_status: faker.helpers.weightedArrayElement([{ weight: 8, value: 'Consented' }, { weight: 2, value: 'Not Recorded' }]),
      residential_status: spec.residential ?? faker.helpers.weightedArrayElement([
        { weight: 6, value: 'Citizen' }, { weight: 2, value: 'Permanent Resident' }, { weight: 2, value: 'International Student' },
        { weight: 1, value: 'Work Permit Holder' }, { weight: 1, value: 'Refugee Claimant' },
      ]),
      priority: faker.helpers.weightedArrayElement([{ weight: 2, value: 'Low' }, { weight: 6, value: 'Normal' }, { weight: 2, value: 'High' }]),
      last_contact_at: null,
      notes: null,
      estimated_tuition_value: faker.helpers.arrayElement([8950, 12400, 14600, 16800, 19750]),
      conversion_status: 'Not Converted',
      email_opt_in: true,
      phone_opt_in: true,
      opted_out: false,
      external_source: fromApi ? 'Website application form' : null,
      lost_reason_id: null,
      lost_reason_details: null,
      closed_by: null,
      closed_at: null,
      deferral_reason: null,
      revised_intake_date: null,
      inactivity_reason: null,
      review_date: null,
      stage_entered_at: iso(createdAt),
      created_by: fromApi ? null : spec.assignee === MANAGER_ID ? MANAGER_ID : spec.assignee,
      updated_by: null,
      created_at: iso(createdAt),
      updated_at: iso(createdAt),
    }
    db.leads.push(lead)
    const programName = PROGRAMS.find((p) => p.program_id === spec.program).name
    lead.notes = `Initial inquiry via ${LEAD_SOURCES.find((s) => s.source_id === spec.source).source_name.toLowerCase()}. Interested in ${programName}. ${faker.helpers.arrayElement([
      'Asked about payment plans and intake dates.',
      'Wants to start as soon as possible.',
      'Working full time – prefers evening contact.',
      'Requested program brochure and fee structure.',
      'Asked about OSAP and financing options.',
    ])}`

    activity(lead, 'lead_created', fromApi ? 'Lead captured via website form' : 'Lead created manually', createdAt, lead.created_by)
    stageChange(lead, null, 'NEW_LEAD', createdAt, lead.created_by)
    db.lead_assignments.push({
      assignment_id: nextId('lead_assignments'),
      lead_id: leadId,
      assigned_to: MANAGER_ID,
      assigned_by: null,
      assignment_method: 'Automatic',
      assignment_reason: null,
      assigned_at: iso(createdAt),
      unassigned_at: spec.assignee === MANAGER_ID ? null : iso(createdAt + 40 * 60 * 1000),
    })
    if (spec.assignee !== MANAGER_ID) {
      const at = createdAt + 40 * 60 * 1000
      db.lead_assignments.push({
        assignment_id: nextId('lead_assignments'),
        lead_id: leadId,
        assigned_to: spec.assignee,
        assigned_by: MANAGER_ID,
        assignment_method: 'Manual',
        assignment_reason: faker.helpers.arrayElement(['Program specialist', 'Workload balancing', 'Initial counsellor allocation']),
        assigned_at: iso(at),
        unassigned_at: null,
      })
      lead.assigned_to = spec.assignee
      activity(lead, 'assigned', `Assigned to ${userName(spec.assignee)}`, at, MANAGER_ID)
    }
    const by = lead.assigned_to

    // Walk the pipeline up to the target stage.
    const target = spec.stage
    const closing = ['DEFERRED', 'LOST', 'INACTIVE'].includes(target)
    const lastPathStage = closing ? faker.helpers.arrayElement(['CONTACT_ATTEMPTED', 'CONTACTED', 'INTERESTED']) : target
    const pathIndex = PATH.indexOf(lastPathStage)
    const stageSteps = pathIndex + (closing ? 1 : 0)
    const span = Math.max(base - createdAt - 2 * HOUR, HOUR)
    const stepAt = (i) => createdAt + HOUR + (span * (i + 1)) / (stageSteps + 1.5)

    let current = 'NEW_LEAD'
    let application = null
    for (let i = 1; i <= pathIndex; i++) {
      const code = PATH[i]
      const at = stepAt(i - 1)
      switch (code) {
        case 'CONTACT_ATTEMPTED':
          communication(lead, 'Phone', 'Outbound', 'No answer', 'Intro call', 'First contact attempt, no answer.', at - HOUR, by)
          break
        case 'CONTACTED':
          communication(lead, 'Phone', 'Outbound', 'Connected', 'Intro call', `Discussed ${programName} details and intake options.`, at - HOUR, by)
          break
        case 'INTERESTED':
          communication(lead, 'Email', 'Outbound', 'Sent', 'Program brochure and admission requirements', 'Sent brochure, fee structure and admission checklist.', at - 2 * HOUR, by)
          task(lead, { subject: 'Confirm program interest', category: 'Call', due_at: at - HOUR, completed_at: at - HOUR, status: 'Completed', completion_outcome: 'Reached – interested' })
          break
        case 'APPLICATION_STARTED': {
          const appId = nextId('applications')
          application = {
            application_id: appId,
            application_number: `APP-${String(300 + appId).padStart(6, '0')}`,
            lead_id: leadId,
            program_id: spec.program,
            intake_id: faker.helpers.arrayElement(INTAKES).intake_id,
            application_type: 'New Application',
            owner_id: by,
            status: 'Draft',
            submitted_at: null,
            decision_recorded_at: null,
            deposit_confirmed_at: null,
            contract_signed_at: null,
            student_id: null,
            created_at: iso(at),
            updated_at: iso(at),
          }
          db.applications.push(application)
          db.lead_conversions.push({
            conversion_id: nextId('lead_conversions'),
            lead_id: leadId,
            application_id: appId,
            student_id: null,
            conversion_type: 'Application',
            conversion_status: 'Completed',
            conversion_method: 'Manual',
            failure_reason: null,
            converted_by: by,
            converted_at: iso(at),
            created_at: iso(at),
            updated_at: iso(at),
          })
          lead.conversion_status = 'Application Created'
          activity(lead, 'application_created', `Application ${application.application_number} created`, at, by, null, { type: 'application', id: appId })
          doc(lead, 'Passport_Copy.jpg', 'ID Proof', 'image/jpeg', at + HOUR, by, 'Valid', { expiry_date: '2031-05-14' })
          doc(lead, 'Academic_Transcript.jpg', 'Education', 'image/jpeg', at + 2 * HOUR, by, i >= 5 ? 'Valid' : 'Pending')
          break
        }
        case 'APPLICATION_SUBMITTED':
          application.status =
            target === 'APPLICATION_SUBMITTED'
              ? faker.helpers.arrayElement(['Submitted', 'Submitted', 'Under Review', 'Additional Docs Required'])
              : 'Submitted'
          application.submitted_at = iso(at)
          doc(lead, 'Application_Form.jpg', 'Application', 'image/jpeg', at, by, 'Pending')
          if (lead.residential_status === 'International Student') {
            doc(lead, 'English_Test_Result.jpg', 'Language Proof', 'image/jpeg', at + HOUR, by, 'Pending', { expiry_date: '2027-03-01' })
          }
          break
        case 'ACCEPTED':
          application.status = 'Approved'
          application.decision_recorded_at = iso(at)
          break
        case 'DEPOSIT_PAID':
          application.deposit_confirmed_at = iso(at)
          break
        case 'ENROLLED':
          application.status = 'Enrolled'
          application.contract_signed_at = iso(at - DAY)
          createOrLinkStudent(db, lead, application, nextId, iso(at))
          lead.conversion_status = 'Enrolled'
          db.lead_conversions.push({
            conversion_id: nextId('lead_conversions'),
            lead_id: leadId,
            application_id: application.application_id,
            student_id: application.student_id,
            conversion_type: 'Enrollment',
            conversion_status: 'Completed',
            conversion_method: 'Automatic',
            failure_reason: null,
            converted_by: by,
            converted_at: iso(at),
            created_at: iso(at),
            updated_at: iso(at),
          })
          doc(lead, 'Photo.jpg', 'Photo', 'image/jpeg', at - 2 * DAY, by, 'Valid')
          break
        default:
          break
      }
      stageChange(lead, current, code, at, code === 'STARTED_PROGRAM' ? 7 : by)
      lead.stage_entered_at = iso(at)
      current = code
    }

    if (closing) {
      const at = stepAt(stageSteps - 1)
      if (target === 'LOST') {
        const reason = faker.helpers.arrayElement([1, 2, 3, 4, 5])
        lead.lost_reason_id = reason
        lead.lost_reason_details = 'Closed after follow-up attempts.'
        lead.closed_by = by
        lead.closed_at = iso(at)
        stageChange(lead, current, 'LOST', at, by, 'Closed after follow-up attempts.')
      } else if (target === 'DEFERRED') {
        lead.deferral_reason = 'Wants to start next intake for work reasons.'
        lead.revised_intake_date = '2027-09-07'
        lead.review_date = '2027-06-01'
        stageChange(lead, current, 'DEFERRED', at, by, lead.deferral_reason, lead.review_date)
      } else {
        lead.inactivity_reason = 'No response after final contact attempt.'
        lead.review_date = new Date(base + 30 * DAY).toISOString().slice(0, 10)
        stageChange(lead, current, 'INACTIVE', at, by, lead.inactivity_reason, lead.review_date)
      }
      lead.stage_entered_at = iso(at)
      current = target
    }
    lead.current_stage_id = STAGE_BY_CODE[current].stage_id
    lead.updated_at = lead.stage_entered_at

    // Open follow-up for leads that are still being worked.
    const active = PATH.indexOf(current) > -1 && PATH.indexOf(current) <= PATH.indexOf('DEPOSIT_PAID')
    if (active && lead.assigned_to !== MANAGER_ID) {
      let dueAt
      if (spec.dueToday) dueAt = todayAt(faker.helpers.arrayElement([10, 13, 15, 16]), 30)
      else if (spec.overdue) dueAt = base - faker.number.int({ min: 26, max: 60 }) * HOUR
      else {
        const roll = faker.number.int({ min: 1, max: 10 })
        if (roll <= 2) dueAt = todayAt(faker.number.int({ min: 10, max: 16 }))
        else if (roll <= 4) dueAt = base - faker.number.int({ min: 20, max: 90 }) * HOUR
        else if (roll <= 9) dueAt = base + faker.number.int({ min: 1, max: 7 }) * DAY
        else dueAt = null // no next action recorded
      }
      if (dueAt) {
        const subjects = {
          NEW_LEAD: 'Initial contact call',
          CONTACT_ATTEMPTED: 'Second contact attempt',
          CONTACTED: 'Follow up re: program questions',
          INTERESTED: `Follow up with ${lead.first_name} re: ${INTAKES[0].name.split(' - ')[1].replace(' Intake', '')} intake`,
          APPLICATION_STARTED: 'Request missing transcript',
          APPLICATION_SUBMITTED: 'Check application review status',
          ACCEPTED: `Send LOA to ${lead.first_name} ${lead.last_name}`,
          DEPOSIT_PAID: 'Follow up on unsigned contract',
        }
        task(lead, {
          subject: subjects[current],
          category: current === 'ACCEPTED' ? 'Email' : current === 'APPLICATION_STARTED' ? 'Document Follow-Up' : 'Call',
          due_at: dueAt,
          created_at: Math.min(dueAt, base) - DAY,
          status: faker.helpers.arrayElement(['Assigned', 'Assigned', 'In Progress']),
          priority: spec.overdue ? 'High' : 'Normal',
        })
      }
    }

    db.lead_notes.push({
      note_id: nextId('lead_notes'),
      lead_id: leadId,
      note_content: lead.notes,
      created_by: lead.created_by ?? MANAGER_ID,
      created_at: lead.created_at,
      updated_at: lead.created_at,
    })
    return lead
  }

  FEATURED.forEach((spec) => buildLead(spec))

  for (let i = 0; i < 110; i++) {
    const stage = faker.helpers.weightedArrayElement(RANDOM_STAGE_WEIGHTS.map(([value, weight]) => ({ value, weight })))
    const unassigned = stage === 'NEW_LEAD' && i % 4 === 0
    const first = faker.person.firstName()
    const last = faker.person.lastName()
    const stageDepth = Math.max(PATH.indexOf(stage), 2)
    buildLead({
      first,
      last,
      program: faker.helpers.arrayElement(PROGRAMS).program_id,
      source: faker.helpers.weightedArrayElement(LEAD_SOURCES.map((s) => ({ value: s.source_id, weight: [10, 12, 13, 14, 18].includes(s.source_id) ? 4 : 1 }))),
      stage,
      assignee: unassigned ? MANAGER_ID : faker.helpers.weightedArrayElement(COUNSELLORS.map((id) => ({ value: id, weight: id === 1 ? 3 : 2 }))),
      phone: `+1 ${faker.helpers.arrayElement(AREA_CODES)} 555 ${faker.string.numeric(4)}`,
      days: stage === 'NEW_LEAD' ? faker.number.float({ min: 0.05, max: 2.5 }) : faker.number.int({ min: stageDepth * 3, max: stageDepth * 7 + 6 }),
      dueToday: i % 9 === 0,
    })
  }

  // A returning student from an earlier intake, so the existing-record check has a match.
  const returning = db.leads.find((l) => l.first_name === 'Carlos' && l.last_name === 'Rivera')
  db.students.push({
    student_id: nextId('students'),
    student_number: 'TVI-2024-0042',
    lead_id: null,
    lead_number: null,
    first_name: returning.first_name,
    last_name: returning.last_name,
    email: returning.email,
    phone_number: returning.phone_number,
    residential_status: returning.residential_status,
    linked_lead_ids: [],
    linked_application_ids: [],
    program_id: 3,
    status: 'Withdrawn',
    created_at: iso(base - 700 * DAY),
    updated_at: iso(base - 500 * DAY),
  })

  // A handful of notifications so the bell is not empty on first login.
  const notify = (userId, title, body, link, hoursAgo) =>
    db.notifications.push({
      notification_id: nextId('notifications'),
      user_id: userId,
      type: 'info',
      title,
      body,
      link,
      is_read: false,
      created_at: iso(base - hoursAgo * HOUR),
      dedupe_key: null,
    })
  const lead = (first) => db.leads.find((l) => l.first_name === first)
  notify(1, 'New lead assigned', 'Emily Carter was assigned to you.', `/leads/${lead('Emily').lead_id}`, 30)
  notify(1, 'Follow-up due today', 'Follow up with Carlos Rivera is due today.', `/leads/${lead('Carlos').lead_id}/follow-ups`, 2)
  notify(1, 'Document uploaded', 'James Wilson uploaded Application_Form.jpg.', `/leads/${lead('James').lead_id}/documents`, 5)
  notify(MANAGER_ID, 'New lead received', 'Noah Patel was captured from a community partner.', `/leads/${lead('Noah').lead_id}`, 2)
  notify(2, 'Follow-up overdue', 'Mei Tanaka follow-up is overdue.', `/leads/${lead('Mei').lead_id}/follow-ups`, 20)

  Object.assign(db, buildRoleData(base))
  return db
}
