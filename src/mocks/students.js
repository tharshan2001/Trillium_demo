/**
 * Student records (SRS §3.3.8). A record is created or linked only once enrollment
 * is confirmed, and keeps the Lead ID it originally came from.
 */
const digits = (value = '') => value.replace(/\D/g, '').slice(-10)
const lower = (value = '') => value.trim().toLowerCase()

/** An existing student with the same lead, email, or phone number and surname. */
export function findStudent(db, lead) {
  const email = lower(lead.email)
  const phone = digits(lead.phone_number)
  return (
    db.students.find(
      (student) =>
        student.linked_lead_ids.includes(lead.lead_id) ||
        (email && lower(student.email) === email) ||
        (phone && digits(student.phone_number) === phone && lower(student.last_name) === lower(lead.last_name)),
    ) ?? null
  )
}

/** Link the lead and application to a student record, creating one only if none exists. */
export function createOrLinkStudent(db, lead, application, nextId, at) {
  let student = findStudent(db, lead)
  const created = !student
  if (!student) {
    const id = nextId('students')
    student = {
      student_id: id,
      student_number: `TVI-2026-${String(100 + id).padStart(4, '0')}`,
      lead_id: lead.lead_id,
      lead_number: lead.lead_number,
      first_name: lead.first_name,
      last_name: lead.last_name,
      email: lead.email,
      phone_number: lead.phone_number,
      residential_status: lead.residential_status,
      linked_lead_ids: [],
      linked_application_ids: [],
      created_at: at,
    }
    db.students.push(student)
  }
  if (!student.lead_id) Object.assign(student, { lead_id: lead.lead_id, lead_number: lead.lead_number })
  if (!student.linked_lead_ids.includes(lead.lead_id)) student.linked_lead_ids.push(lead.lead_id)
  if (!student.linked_application_ids.includes(application.application_id)) student.linked_application_ids.push(application.application_id)
  Object.assign(student, { status: 'Enrolled', program_id: application.program_id, updated_at: at })
  application.student_id = student.student_number
  return { student, created }
}
