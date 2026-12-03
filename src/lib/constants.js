export const ROLES = {
  TVI_TEAM: 'TVI_TEAM',
  TVI_TEAM_MANAGER: 'TVI_TEAM_MANAGER',
  MANAGEMENT_OPERATOR: 'MANAGEMENT_OPERATOR',
  LMS_MANAGER: 'LMS_MANAGER',
  PLACEMENT_COORDINATOR: 'PLACEMENT_COORDINATOR',
}

export const ROLE_LABELS = {
  TVI_TEAM: 'Team Member',
  TVI_TEAM_MANAGER: 'Team Manager',
  MANAGEMENT_OPERATOR: 'Management Operator',
  LMS_MANAGER: 'LMS Manager',
  PLACEMENT_COORDINATOR: 'Placement Coordinator',
}

/** SRS §3.3.4 – the 13 pipeline stages, in display order. */
export const STAGES = [
  { stage_id: 1, stage_code: 'NEW_LEAD', stage_name: 'New Lead', display_order: 1, is_terminal: false },
  { stage_id: 2, stage_code: 'CONTACT_ATTEMPTED', stage_name: 'Contact Attempted', display_order: 2, is_terminal: false },
  { stage_id: 3, stage_code: 'CONTACTED', stage_name: 'Contacted', display_order: 3, is_terminal: false },
  { stage_id: 4, stage_code: 'INTERESTED', stage_name: 'Interested', display_order: 4, is_terminal: false },
  { stage_id: 5, stage_code: 'APPLICATION_STARTED', stage_name: 'Application Started', display_order: 5, is_terminal: false },
  { stage_id: 6, stage_code: 'APPLICATION_SUBMITTED', stage_name: 'Application Submitted', display_order: 6, is_terminal: false },
  { stage_id: 7, stage_code: 'ACCEPTED', stage_name: 'Accepted', display_order: 7, is_terminal: false },
  { stage_id: 8, stage_code: 'DEPOSIT_PAID', stage_name: 'Deposit Paid', display_order: 8, is_terminal: false },
  { stage_id: 9, stage_code: 'ENROLLED', stage_name: 'Enrolled', display_order: 9, is_terminal: false },
  { stage_id: 10, stage_code: 'STARTED_PROGRAM', stage_name: 'Started Program', display_order: 10, is_terminal: true },
  { stage_id: 11, stage_code: 'DEFERRED', stage_name: 'Deferred', display_order: 11, is_terminal: false },
  { stage_id: 12, stage_code: 'LOST', stage_name: 'Lost', display_order: 12, is_terminal: true },
  { stage_id: 13, stage_code: 'INACTIVE', stage_name: 'Inactive', display_order: 13, is_terminal: false },
]

export const STAGE_BY_CODE = Object.fromEntries(STAGES.map((s) => [s.stage_code, s]))
export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.stage_id, s]))

/** SRS §3.3.4 – Pipeline Stage Minimum Requirements. */
export const STAGE_REQUIREMENTS = {
  NEW_LEAD: 'Contact name or identifier, source and available contact information.',
  CONTACT_ATTEMPTED: 'An actual call attempt, email or other outreach activity is logged.',
  CONTACTED: 'A two-way conversation or response is recorded. An unanswered call does not qualify.',
  INTERESTED: 'Program interest is confirmed and the next action is recorded.',
  APPLICATION_STARTED: 'A linked application record exists.',
  APPLICATION_SUBMITTED: 'Required application fields and submission requirements are complete.',
  ACCEPTED: 'An authorized admissions user records the decision and supports approval.',
  DEPOSIT_PAID: "Finance confirms a qualifying payment against TVI's configured deposit requirement.",
  ENROLLED: 'Required acceptance, contract, payment arrangement and enrolment conditions are verified.',
  STARTED_PROGRAM: 'An authorized academic or student administration user confirms the start.',
  DEFERRED: 'Revised intake or review date and reason are recorded.',
  LOST: 'A closure reason is required.',
  INACTIVE: 'Inactivity reason and review date are required.',
}

/** Stages where the lead is still being actively worked. */
export const ACTIVE_STAGE_CODES = [
  'NEW_LEAD',
  'CONTACT_ATTEMPTED',
  'CONTACTED',
  'INTERESTED',
  'APPLICATION_STARTED',
  'APPLICATION_SUBMITTED',
  'ACCEPTED',
  'DEPOSIT_PAID',
]

export const LEAD_SOURCES = [
  { source_id: 1, source_name: 'Cold Call', tone: 'gray' },
  { source_id: 2, source_name: 'Existing Customer', tone: 'teal' },
  { source_id: 3, source_name: 'Self Generated', tone: 'neutral' },
  { source_id: 4, source_name: 'Employee', tone: 'sky' },
  { source_id: 5, source_name: 'Partner', tone: 'purple' },
  { source_id: 6, source_name: 'Public Relations', tone: 'pink' },
  { source_id: 7, source_name: 'Direct Mail', tone: 'sky' },
  { source_id: 8, source_name: 'Conference', tone: 'orange' },
  { source_id: 9, source_name: 'Trade Show', tone: 'orange' },
  { source_id: 10, source_name: 'Website', tone: 'blue' },
  { source_id: 11, source_name: 'Word of Mouth', tone: 'green' },
  { source_id: 12, source_name: 'Google', tone: 'blue' },
  { source_id: 13, source_name: 'Social Media', tone: 'pink' },
  { source_id: 14, source_name: 'Referral', tone: 'green' },
  { source_id: 15, source_name: 'Community Partner', tone: 'purple' },
  { source_id: 16, source_name: 'Recruitment Event', tone: 'orange' },
  { source_id: 17, source_name: 'Education Agent', tone: 'purple' },
  { source_id: 18, source_name: 'Walk-in', tone: 'yellow' },
  { source_id: 19, source_name: 'Returning Student', tone: 'teal' },
  { source_id: 20, source_name: 'Other', tone: 'gray' },
]

export const PROGRAMS = [
  { program_id: 1, name: 'Practical Nursing', code: 'PN' },
  { program_id: 2, name: 'Personal Support Worker', code: 'PSW' },
  { program_id: 3, name: 'Medical Office Administration', code: 'MOA' },
  { program_id: 4, name: 'Early Childhood Ed.', code: 'ECA' },
  { program_id: 5, name: 'IT Network Admin', code: 'ITNA' },
  { program_id: 6, name: 'Business Administration', code: 'BA' },
  { program_id: 7, name: 'Data Analytics Diploma', code: 'DAD' },
  { program_id: 8, name: 'Cybersecurity Certificate', code: 'CYB' },
  { program_id: 9, name: 'Web Development', code: 'WEB' },
]

export const INTAKES = [
  { intake_id: 1, name: '2027 - January Intake', start_date: '2027-01-11' },
  { intake_id: 2, name: '2027 - May Intake', start_date: '2027-05-03' },
  { intake_id: 3, name: '2027 - September Intake', start_date: '2027-09-07' },
  { intake_id: 4, name: '2028 - January Intake', start_date: '2028-01-10' },
]

export const CAMPUSES = ['Toronto (Main)', 'Mississauga', 'Online']
export const DELIVERY_MODES = ['In-class', 'Hybrid', 'Online']
export const APPLICATION_TYPES = ['New Application', 'Re-admission', 'Transfer']

export const CONTACT_METHODS = ['Email', 'Phone', 'WhatsApp', 'SMS']
export const CONSENT_STATUSES = ['Consented', 'Not Recorded', 'Declined', 'Withdrawn']
export const RESIDENTIAL_STATUSES = [
  'Citizen',
  'Permanent Resident',
  'Refugee Claimant',
  'Work Permit Holder',
  'International Student',
  'Other',
]
export const PRIORITIES = ['Low', 'Normal', 'High', 'Critical']

export const TASK_STATUSES = ['New', 'Assigned', 'In Progress', 'Waiting', 'Completed', 'Cancelled']
export const OPEN_TASK_STATUSES = ['New', 'Assigned', 'In Progress', 'Waiting']
export const TASK_CATEGORIES = ['Call', 'Email', 'Meeting', 'WhatsApp', 'Document Follow-Up', 'Other']
export const TASK_OUTCOMES = [
  'Reached – interested',
  'Reached – not interested',
  'Left voicemail',
  'No answer',
  'Email sent',
  'Documents received',
  'Meeting held',
  'Other',
]

export const COMMUNICATION_TYPES = ['Email', 'WhatsApp', 'Phone', 'Meeting']
export const COMMUNICATION_OUTCOMES = {
  Phone: ['Connected', 'No answer', 'Left voicemail', 'Wrong number'],
  Email: ['Sent', 'Replied', 'Bounced'],
  WhatsApp: ['Sent', 'Replied', 'Not delivered'],
  Meeting: ['Held', 'No show', 'Rescheduled'],
}
/** Outcomes that count as a two-way conversation (stage "Contacted"). */
export const TWO_WAY_OUTCOMES = ['Connected', 'Replied', 'Held']

export const LOST_REASONS = [
  { reason_id: 1, reason_name: 'Unable to contact' },
  { reason_id: 2, reason_name: 'Tuition concerns' },
  { reason_id: 3, reason_name: 'Financing unavailable' },
  { reason_id: 4, reason_name: 'Chose a competing institution' },
  { reason_id: 5, reason_name: 'Duplicate inquiry' },
  { reason_id: 6, reason_name: 'Program not offered / not eligible' },
  { reason_id: 7, reason_name: 'Other' },
]

export const DOCUMENT_TYPES = ['ID Proof', 'Education', 'Language Proof', 'Application', 'Photo', 'Residency', 'Other']
export const VERIFICATION_STATUSES = ['Pending', 'Valid', 'Rejected', 'Expired']

/**
 * Lead document upload rules. The client UI mock allows PDF/JPG/PNG up to 10 MB;
 * the SRS text says "images only, 50 MB". Change here once the client confirms.
 */
/** SRS §3.3.7 – lead documents are images only, up to 50 MB (52,428,800 bytes). */
export const DOCUMENT_UPLOAD = {
  accept: {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
  },
  label: 'JPG, PNG',
  maxBytes: 50 * 1024 * 1024,
}

export const APPLICATION_STATUSES = ['Draft', 'Submitted', 'Under Review', 'Additional Docs Required', 'Approved', 'Enrolled']

export const TIME_ZONE = 'America/Toronto'
