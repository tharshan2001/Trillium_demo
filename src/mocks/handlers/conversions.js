import { APPLICATION_TYPES, INTAKES, PROGRAMS, STAGE_BY_ID } from '@/lib/constants'
import { getDb, nextId, nowIso } from '../db'
import { fail, json, readBody, requireUser, route, validationError } from '../http'
import {
  addActivity,
  addAudit,
  applicationForLead,
  canSeeLead,
  fullName,
  serializeApplication,
  serializeLead,
  userById,
  userRef,
  validateLeadInput,
} from '../services'
import { applyStageMove } from '../stage-rules'
import { findStudent } from '../students'
import { findLeadFor } from './leads'

const ELIGIBLE_STAGES = ['INTERESTED']

function conversionChecks(lead) {
  const app = applicationForLead(lead.lead_id)
  const stage = STAGE_BY_ID[lead.current_stage_id]
  const missingFields = Object.keys(validateLeadInput(lead))
  const docs = getDb().lead_documents.filter((d) => d.lead_id === lead.lead_id && d.is_current_version && !d.is_archived)
  const student = findStudent(getDb(), lead)
  const checks = [
    {
      key: 'no_existing_application',
      label: 'No existing application found for this lead.',
      passed: !app,
      detail: app ? `Application ${app.application_number} is already linked.` : null,
      blocking: true,
    },
    {
      key: 'mandatory_information',
      label: 'Mandatory lead information is complete.',
      passed: missingFields.length === 0,
      detail: missingFields.length ? `Missing: ${missingFields.join(', ').replaceAll('_', ' ')}` : null,
      blocking: true,
    },
    {
      key: 'consent',
      label: 'Consent to contact is recorded.',
      passed: lead.consent_status === 'Consented',
      detail: lead.consent_status !== 'Consented' ? `Consent status is “${lead.consent_status}”.` : null,
      blocking: true,
    },
    {
      key: 'eligible_stage',
      label: 'Lead stage is eligible for conversion (Interested).',
      passed: ELIGIBLE_STAGES.includes(stage.stage_code),
      detail: !ELIGIBLE_STAGES.includes(stage.stage_code) ? `Current stage is ${stage.stage_name}.` : null,
      blocking: true,
    },
    {
      key: 'student_record',
      label: 'Existing student records checked.',
      passed: true,
      detail: student
        ? `Matches student ${student.student_number}. It will be linked when enrollment is confirmed.`
        : 'No existing student record. One is created only when enrollment is confirmed.',
      blocking: false,
    },
    {
      key: 'documents',
      label: 'Supporting documents available to transfer.',
      passed: docs.length > 0,
      detail: docs.length ? `${docs.length} document${docs.length > 1 ? 's' : ''} will be linked.` : 'None yet – they can be collected on the application.',
      blocking: false,
    },
  ]
  return { checks, eligible: checks.filter((c) => c.blocking).every((c) => c.passed), application: serializeApplication(app) }
}

function serializeConversion(row) {
  const app = row.application_id ? getDb().applications.find((a) => a.application_id === row.application_id) : null
  return { ...row, application_number: app?.application_number ?? null, converter: userRef(row.converted_by) }
}

export const conversionHandlers = [
  route.get('/leads/:id/conversion-checks', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    return conversionChecks(findLeadFor(user, params.id))
  }),

  route.get('/leads/:id/conversions', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const lead = findLeadFor(user, params.id)
    return {
      data: getDb()
        .lead_conversions.filter((c) => c.lead_id === lead.lead_id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(serializeConversion),
    }
  }),

  route.post('/leads/:id/convert', async ({ request, params }) => {
    const user = requireUser(request, 'leads.convert')
    const lead = findLeadFor(user, params.id)
    const body = await readBody(request)
    const db = getDb()
    const ts = nowIso()

    const errors = {}
    if (!PROGRAMS.some((p) => p.program_id === Number(body.program_id))) errors.program_id = 'Select the program.'
    if (!INTAKES.some((i) => i.intake_id === Number(body.intake_id))) errors.intake_id = 'Select the intake.'
    if (!APPLICATION_TYPES.includes(body.application_type)) errors.application_type = 'Select the application type.'
    const owner = userById(Number(body.owner_id))
    if (!owner || !['TVI_TEAM', 'TVI_TEAM_MANAGER'].includes(owner.role)) errors.owner_id = 'Select the application owner.'
    if (Object.keys(errors).length) validationError(errors)

    // Repeated clicks or retries return the existing application instead of creating another.
    const existing = applicationForLead(lead.lead_id)
    if (existing) {
      fail(409, `This lead is already linked to application ${existing.application_number}.`, { application: serializeApplication(existing) })
    }

    const { checks, eligible } = conversionChecks(lead)
    if (!eligible) {
      const failed = checks.filter((c) => c.blocking && !c.passed)
      db.lead_conversions.push({
        conversion_id: nextId('lead_conversions'),
        lead_id: lead.lead_id,
        application_id: null,
        student_id: null,
        conversion_type: 'Application',
        conversion_status: 'Failed',
        conversion_method: 'Manual',
        failure_reason: failed.map((c) => c.detail ?? c.label).join(' '),
        converted_by: user.user_id,
        converted_at: null,
        created_at: ts,
        updated_at: ts,
      })
      fail(422, 'Pre-conversion checks did not pass.', { checks })
    }

    const appId = nextId('applications')
    const application = {
      application_id: appId,
      application_number: `APP-${String(300 + appId).padStart(6, '0')}`,
      lead_id: lead.lead_id,
      program_id: Number(body.program_id),
      intake_id: Number(body.intake_id),
      application_type: body.application_type,
      owner_id: owner.user_id,
      status: 'Draft',
      submitted_at: null,
      decision_recorded_at: null,
      deposit_confirmed_at: null,
      contract_signed_at: null,
      student_id: null,
      // Personal, contact and recruitment details copied from the lead.
      applicant: {
        first_name: lead.first_name,
        last_name: lead.last_name,
        email: lead.email,
        phone_number: lead.phone_number,
        residential_status: lead.residential_status,
      },
      linked_document_ids: db.lead_documents.filter((d) => d.lead_id === lead.lead_id && d.is_current_version && !d.is_archived).map((d) => d.document_id),
      created_at: ts,
      updated_at: ts,
    }
    db.applications.push(application)
    db.lead_conversions.push({
      conversion_id: nextId('lead_conversions'),
      lead_id: lead.lead_id,
      application_id: appId,
      student_id: null,
      conversion_type: 'Application',
      conversion_status: 'Completed',
      conversion_method: 'Manual',
      failure_reason: null,
      converted_by: user.user_id,
      converted_at: ts,
      created_at: ts,
      updated_at: ts,
    })
    lead.conversion_status = 'Application Created'
    addActivity(lead.lead_id, 'application_created', `Application ${application.application_number} created`, {
      by: user.user_id,
      related: { type: 'application', id: appId },
    })
    addAudit('lead', lead.lead_id, 'converted', { by: user.user_id, changes: { application_number: application.application_number } })
    applyStageMove(lead, 'APPLICATION_STARTED', { reason: `Application ${application.application_number} created` }, user)

    return json({ application: serializeApplication(application), lead: serializeLead(lead) }, 201)
  }),

  /* Read-only application stub – Application Management (§3.5) is outside this release. */
  route.get('/applications/:id', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const app = getDb().applications.find((a) => a.application_id === Number(params.id))
    if (!app) fail(404, 'Application not found.')
    const lead = getDb().leads.find((l) => l.lead_id === app.lead_id)
    if (!canSeeLead(user, lead)) fail(403, 'This application belongs to a lead that is not assigned to you.')
    return { ...serializeApplication(app), lead: serializeLead(lead) }
  }),

  /* Demo-only: simulate events owned by other modules (applicant, Finance, contracts). */
  route.post('/applications/:id/simulate', async ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const app = getDb().applications.find((a) => a.application_id === Number(params.id))
    if (!app) fail(404, 'Application not found.')
    const lead = getDb().leads.find((l) => l.lead_id === app.lead_id)
    if (!canSeeLead(user, lead)) fail(403, 'Not allowed.')
    const { action } = await readBody(request)
    const ts = nowIso()
    const labels = {
      submit: 'Applicant submitted the application',
      deposit: 'Finance confirmed the deposit payment',
      contract: 'Enrollment contract signed via DocuSign',
    }
    if (action === 'submit') {
      if (app.status !== 'Draft') fail(422, 'Application is already submitted.')
      app.status = 'Submitted'
      app.submitted_at = ts
    } else if (action === 'deposit') {
      if (app.deposit_confirmed_at) fail(422, 'Deposit already confirmed.')
      app.deposit_confirmed_at = ts
    } else if (action === 'contract') {
      if (app.contract_signed_at) fail(422, 'Contract already signed.')
      app.contract_signed_at = ts
    } else {
      validationError({ action: 'Unknown action.' })
    }
    app.updated_at = ts
    addActivity(lead.lead_id, 'application_updated', `${labels[action]} (${app.application_number})`, { related: { type: 'application', id: app.application_id } })
    return { ...serializeApplication(app), lead: serializeLead(lead), message: `${labels[action]} – ${fullName(lead)}` }
  }),
]
