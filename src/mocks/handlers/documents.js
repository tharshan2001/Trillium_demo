import { DOCUMENT_TYPES, DOCUMENT_UPLOAD, VERIFICATION_STATUSES } from '@/lib/constants'
import { can } from '@/lib/permissions'
import { fileStore, getDb, nextId, nowIso } from '../db'
import { fail, json, readBody, requireUser, route, validationError } from '../http'
import { addActivity, addAudit, fullName, userRef } from '../services'
import { findLeadFor } from './leads'

const SIGNATURES = {
  'application/pdf': [[0x25, 0x50, 0x44, 0x46]],
  'image/png': [[0x89, 0x50, 0x4e, 0x47]],
  'image/jpeg': [[0xff, 0xd8, 0xff]],
}

/** Check type, size and the file's real content (magic bytes), not just its extension. */
async function validateFile(file) {
  if (!(file instanceof File) || file.size === 0) return 'Select a file to upload.'
  const allowed = Object.keys(DOCUMENT_UPLOAD.accept)
  const extension = `.${file.name.split('.').pop()?.toLowerCase()}`
  const allowedExtensions = Object.values(DOCUMENT_UPLOAD.accept).flat()
  if (!allowed.includes(file.type) || !allowedExtensions.includes(extension)) {
    return `Unsupported file format. Supported: ${DOCUMENT_UPLOAD.label}.`
  }
  if (file.size > DOCUMENT_UPLOAD.maxBytes) {
    return `File is too large. Maximum size is ${Math.round(DOCUMENT_UPLOAD.maxBytes / 1024 / 1024)} MB.`
  }
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const valid = SIGNATURES[file.type].some((sig) => sig.every((byte, i) => head[i] === byte))
  if (!valid) return 'The file content does not match its format. It may be corrupted or renamed.'
  return null
}

function serializeDocument(doc) {
  return { ...doc, uploader: userRef(doc.uploaded_by), verifier: userRef(doc.verified_by), archiver: userRef(doc.archived_by) }
}

function findDocFor(user, id) {
  const doc = getDb().lead_documents.find((d) => d.document_id === Number(id))
  if (!doc) fail(404, 'Document not found.')
  const lead = findLeadFor(user, doc.lead_id)
  if (doc.is_archived && !can(user, 'documents.view_archived')) fail(403, 'Archived documents are restricted.')
  return { doc, lead }
}

function storeFile(file) {
  const reference = `upload-${crypto.randomUUID()}`
  fileStore.set(reference, file)
  return reference
}

/** Minimal one-page PDF so seeded documents can be opened in the demo. */
function placeholderPdf(title) {
  const text = `TVI demo document: ${title}`.replace(/[()\\]/g, '')
  const content = `BT /F1 18 Tf 72 720 Td (${text}) Tj ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let body = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((obj, i) => {
    offsets.push(body.length)
    body += `${i + 1} 0 obj\n${obj}\nendobj\n`
  })
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return body
}

export const documentHandlers = [
  route.get('/leads/:id/documents', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const lead = findLeadFor(user, params.id)
    const p = new URL(request.url).searchParams
    const includeArchived = p.get('include_archived') === 'true' && can(user, 'documents.view_archived')
    const search = p.get('search')?.toLowerCase()
    const rows = getDb()
      .lead_documents.filter((d) => d.lead_id === lead.lead_id && d.is_current_version)
      .filter((d) => includeArchived || !d.is_archived)
      .filter((d) => !p.get('document_type') || d.document_type === p.get('document_type'))
      .filter((d) => !p.get('status') || d.verification_status === p.get('status'))
      .filter((d) => !search || d.document_title.toLowerCase().includes(search) || d.original_filename.toLowerCase().includes(search))
      .sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at))
      .map(serializeDocument)
    return { data: rows }
  }),

  route.post('/leads/:id/documents', async ({ request, params }) => {
    const user = requireUser(request, 'documents.manage')
    const lead = findLeadFor(user, params.id)
    const form = await readBody(request)
    const file = form.get('file')
    const errors = {}
    const fileError = await validateFile(file)
    if (fileError) errors.file = fileError
    if (!DOCUMENT_TYPES.includes(form.get('document_type'))) errors.document_type = 'Select the document type.'
    if (!form.get('document_title')?.trim()) errors.document_title = 'Document name is required.'
    if ((form.get('description') ?? '').length > 250) errors.description = 'Description must be 250 characters or fewer.'
    if (Object.keys(errors).length) validationError(errors)
    const ts = nowIso()
    const doc = {
      document_id: nextId('lead_documents'),
      lead_id: lead.lead_id,
      document_title: form.get('document_title').trim(),
      document_type: form.get('document_type'),
      original_filename: file.name,
      storage_reference: storeFile(file),
      mime_type: file.type,
      file_size: file.size,
      version_number: 1,
      previous_version_id: null,
      verification_status: 'Pending',
      is_current_version: true,
      verification_remarks: null,
      verified_by: null,
      verified_at: null,
      expiry_date: form.get('expiry_date') || null,
      description: form.get('description')?.trim() || null,
      is_archived: false,
      archived_by: null,
      archived_at: null,
      uploaded_by: user.user_id,
      uploaded_at: ts,
    }
    getDb().lead_documents.push(doc)
    addActivity(lead.lead_id, 'document_uploaded', `Document uploaded: ${doc.original_filename}`, { by: user.user_id, related: { type: 'document', id: doc.document_id } })
    addAudit('lead_document', doc.document_id, 'uploaded', { by: user.user_id })
    return json(serializeDocument(doc), 201)
  }),

  route.post('/documents/:id/replace', async ({ request, params }) => {
    const user = requireUser(request, 'documents.manage')
    const { doc, lead } = findDocFor(user, params.id)
    if (!doc.is_current_version || doc.is_archived) fail(422, 'Only the current, active version can be replaced.')
    const form = await readBody(request)
    const file = form.get('file')
    const fileError = await validateFile(file)
    if (fileError) validationError({ file: fileError })
    const ts = nowIso()
    doc.is_current_version = false
    const next = {
      ...doc,
      document_id: nextId('lead_documents'),
      original_filename: file.name,
      storage_reference: storeFile(file),
      mime_type: file.type,
      file_size: file.size,
      version_number: doc.version_number + 1,
      previous_version_id: doc.document_id,
      verification_status: 'Pending',
      is_current_version: true,
      verification_remarks: null,
      verified_by: null,
      verified_at: null,
      expiry_date: form.get('expiry_date') || doc.expiry_date,
      uploaded_by: user.user_id,
      uploaded_at: ts,
    }
    getDb().lead_documents.push(next)
    addActivity(lead.lead_id, 'document_replaced', `Document replaced: ${next.document_title} (v${next.version_number})`, { by: user.user_id, related: { type: 'document', id: next.document_id } })
    addAudit('lead_document', next.document_id, 'replaced', { by: user.user_id, changes: { previous_version_id: doc.document_id } })
    return json(serializeDocument(next), 201)
  }),

  route.post('/documents/:id/verify', async ({ request, params }) => {
    const user = requireUser(request, 'documents.verify')
    const { doc, lead } = findDocFor(user, params.id)
    const { verification_status, remarks = '' } = await readBody(request)
    if (!VERIFICATION_STATUSES.includes(verification_status)) validationError({ verification_status: 'Select a verification status.' })
    if (verification_status === 'Rejected' && !remarks.trim()) validationError({ remarks: 'Remarks are required when rejecting a document.' })
    const previous = doc.verification_status
    doc.verification_status = verification_status
    doc.verification_remarks = remarks.trim() || null
    doc.verified_by = user.user_id
    doc.verified_at = nowIso()
    addActivity(lead.lead_id, 'document_verified', `Document ${verification_status.toLowerCase()}: ${doc.document_title}`, { by: user.user_id, details: doc.verification_remarks })
    addAudit('lead_document', doc.document_id, 'verification_changed', { by: user.user_id, changes: { verification_status: { from: previous, to: verification_status } } })
    return serializeDocument(doc)
  }),

  route.post('/documents/:id/archive', async ({ request, params }) => {
    const user = requireUser(request, 'documents.manage')
    const { doc, lead } = findDocFor(user, params.id)
    if (doc.is_archived) fail(422, 'Document is already archived.')
    const { reason = '' } = await readBody(request)
    doc.is_archived = true
    doc.archived_by = user.user_id
    doc.archived_at = nowIso()
    addActivity(lead.lead_id, 'document_archived', `Document archived: ${doc.document_title}`, { by: user.user_id, details: reason.trim() || null })
    addAudit('lead_document', doc.document_id, 'archived', { by: user.user_id })
    return serializeDocument(doc)
  }),

  route.get('/documents/:id/versions', ({ request, params }) => {
    const user = requireUser(request, 'leads.view')
    const { doc } = findDocFor(user, params.id)
    const versions = []
    let cursor = doc
    while (cursor) {
      versions.push(serializeDocument(cursor))
      cursor = cursor.previous_version_id ? getDb().lead_documents.find((d) => d.document_id === cursor.previous_version_id) : null
    }
    if (versions.length > 1 && !can(user, 'documents.view_archived')) {
      return { data: versions.slice(0, 1), restricted: true }
    }
    return { data: versions }
  }),

  route.get('/files/:ref', ({ request, params }) => {
    requireUser(request, 'leads.view')
    const ref = decodeURIComponent(params.ref)
    const doc = getDb().lead_documents.find((d) => d.storage_reference === ref)
    if (!doc) fail(404, 'File not found.')
    const stored = fileStore.get(ref)
    const headers = { 'Content-Disposition': `inline; filename="${doc.original_filename}"` }
    if (stored) return new Response(stored, { headers: { ...headers, 'Content-Type': stored.type } })
    if (doc.mime_type === 'application/pdf') {
      return new Response(placeholderPdf(`${doc.document_title} – ${fullName(getDb().leads.find((l) => l.lead_id === doc.lead_id))}`), {
        headers: { ...headers, 'Content-Type': 'application/pdf' },
      })
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="100%" height="100%" fill="#fbf1f2"/><text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#8f2d35">${doc.original_filename}</text></svg>`
    return new Response(svg, { headers: { ...headers, 'Content-Type': 'image/svg+xml' } })
  }),
]
