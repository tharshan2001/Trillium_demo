import { fileUrl, tokenStore } from './api-client'
import { DOCUMENT_UPLOAD } from './constants'
import { formatBytes } from './format'

async function fetchFile(storageReference) {
  const res = await fetch(fileUrl(storageReference), { headers: { Authorization: `Bearer ${tokenStore.get()}` } })
  if (!res.ok) throw new Error('Could not load the file.')
  return res.blob()
}

export async function openFile(doc) {
  const blob = await fetchFile(doc.storage_reference)
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function downloadFile(doc) {
  const blob = await fetchFile(doc.storage_reference)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = doc.original_filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Validate type and size in the browser; the API re-checks type, size and file content. */
export function checkFile(file) {
  if (!file) return 'Select a file to upload.'
  const ext = `.${file.name.split('.').pop()?.toLowerCase()}`
  const allowed = Object.entries(DOCUMENT_UPLOAD.accept).some(([mime, exts]) => file.type === mime && exts.includes(ext))
  if (!allowed) return `Unsupported file format. Supported: ${DOCUMENT_UPLOAD.label}.`
  if (file.size > DOCUMENT_UPLOAD.maxBytes) return `File is too large. Maximum size is ${formatBytes(DOCUMENT_UPLOAD.maxBytes)}.`
  return null
}

