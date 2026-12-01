import { useState } from 'react'
import { Download, Eye, FileImage, FileText, Loader2, MoreHorizontal, Search, Upload } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pill, StatusPill } from '@/components/common/badges'
import { FileDropzone } from '@/components/common/FileDropzone'
import { CharCounterTextarea, Field, NativeSelect } from '@/components/common/form'
import { EmptyState, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { VERIFICATION_STATUSES } from '@/lib/constants'
import { checkFile, downloadFile, openFile } from '@/lib/files'
import { formatBytes, formatDate, formatDateTime } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { useApiMutation, useClock, useLookups } from '@/lib/query'
import { useDocumentVersions, useLeadDocuments } from '../api'

const isExpired = (doc, now) => doc.expiry_date && new Date(doc.expiry_date) < new Date(now)

function DocStatus({ doc, now }) {
  if (doc.is_archived) return <StatusPill status="Archived" />
  if (isExpired(doc, now)) return <StatusPill status="Expired" />
  return <StatusPill status={doc.verification_status} />
}

function UploadPanel({ lead, replacing, open, onOpenChange }) {
  const { data: lookups } = useLookups()
  const [form, setForm] = useState({ document_type: '', document_title: '', expiry_date: '', description: '' })
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const reset = () => {
    setForm({ document_type: '', document_title: '', expiry_date: '', description: '' })
    setFile(null)
    setErrors({})
  }
  const upload = useApiMutation(
    (formData) => (replacing ? api.post(`/documents/${replacing.document_id}/replace`, formData) : api.post(`/leads/${lead.lead_id}/documents`, formData)),
    {
      success: replacing ? 'New version uploaded' : 'Document uploaded',
      onSuccess: () => {
        reset()
        onOpenChange(false)
      },
      onError: (error) => (error.status === 422 ? setErrors(error.errors) : toast.error(error.message)),
    },
  )
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const submit = (e) => {
    e.preventDefault()
    const next = {}
    const fileError = checkFile(file)
    if (fileError) next.file = fileError
    if (!replacing) {
      if (!form.document_type) next.document_type = 'Select the document type.'
      if (!form.document_title.trim()) next.document_title = 'Document name is required.'
    }
    setErrors(next)
    if (Object.keys(next).length) return
    const data = new FormData()
    data.append('file', file)
    Object.entries(form).forEach(([k, v]) => v && data.append(k, v))
    upload.mutate(data)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) reset()
        onOpenChange(o)
      }}
    >
      <SheetContent className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle className="flex items-center gap-2">
            <Upload className="size-5 text-brand-500" /> {replacing ? 'Replace Document' : 'Upload Document'}
          </SheetTitle>
          <SheetDescription>{replacing ? `${replacing.document_title} – the current file becomes version ${replacing.version_number}.` : lead.full_name}</SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="flex flex-1 flex-col overflow-hidden">
          <div className="grid flex-1 content-start gap-4 overflow-y-auto p-4">
            {!replacing && (
              <>
                <Field label="Document Type" htmlFor="document_type" required error={errors.document_type}>
                  <NativeSelect id="document_type" value={form.document_type} onChange={set('document_type')} invalid={!!errors.document_type}>
                    <option value="">Select type…</option>
                    {lookups?.document_types.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Document Name" htmlFor="document_title" required error={errors.document_title}>
                  <Input id="document_title" value={form.document_title} onChange={set('document_title')} placeholder="e.g. Passport Copy" aria-invalid={!!errors.document_title} />
                </Field>
              </>
            )}
            <Field label="File" required error={errors.file}>
              <FileDropzone
                file={file}
                error={errors.file}
                onChange={(f) => {
                  setFile(f)
                  setErrors((e) => ({ ...e, file: f ? checkFile(f) : undefined }))
                  if (f && !form.document_title && !replacing) setForm((v) => ({ ...v, document_title: f.name.replace(/\.[^.]+$/, '').replaceAll('_', ' ') }))
                }}
              />
            </Field>
            <Field label="Expiry Date" htmlFor="expiry_date" help="Where applicable (e.g. passport, permit, test result).">
              <Input id="expiry_date" type="date" value={form.expiry_date} onChange={set('expiry_date')} />
            </Field>
            {!replacing && (
              <Field label="Description (Optional)" htmlFor="description" error={errors.description}>
                <CharCounterTextarea id="description" maxLength={250} value={form.description} onChange={set('description')} placeholder="Student passport copy for application." />
              </Field>
            )}
          </div>
          <SheetFooter className="flex-row justify-end border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={upload.isPending}>
              {upload.isPending && <Loader2 className="animate-spin" />} Upload
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function VerifyDialog({ doc, onOpenChange }) {
  const [status, setStatus] = useState(doc?.verification_status === 'Pending' ? 'Valid' : (doc?.verification_status ?? 'Valid'))
  const [remarks, setRemarks] = useState('')
  const [errors, setErrors] = useState({})
  const verify = useApiMutation((body) => api.post(`/documents/${doc.document_id}/verify`, body), {
    success: 'Verification updated',
    onSuccess: () => onOpenChange(false),
    onError: (error) => (error.status === 422 ? setErrors(error.errors) : toast.error(error.message)),
  })
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (status === 'Rejected' && !remarks.trim()) return setErrors({ remarks: 'Remarks are required when rejecting a document.' })
        verify.mutate({ verification_status: status, remarks })
      }}
    >
      <Field label="Verification status" htmlFor="verification_status" required>
        <NativeSelect id="verification_status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {VERIFICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === 'Valid' ? 'Verified (valid)' : s}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Remarks" htmlFor="remarks" required={status === 'Rejected'} error={errors.remarks}>
        <CharCounterTextarea id="remarks" maxLength={250} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder={status === 'Rejected' ? 'Explain what needs to change' : 'Optional'} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={verify.isPending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  )
}

function VersionsList({ doc }) {
  const { data, isLoading } = useDocumentVersions(doc.document_id)
  if (isLoading) return <LoadingBlock />
  return (
    <>
      <ul className="divide-y rounded-lg border">
        {data?.data.map((v) => (
          <li key={v.document_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <div className="min-w-0">
              <p className="font-medium">
                v{v.version_number} – {v.original_filename} {v.is_current_version && <Pill tone="green">Current</Pill>}
              </p>
              <p className="text-xs text-muted-foreground">
                {v.uploader?.name} · {formatDateTime(v.uploaded_at)} · {formatBytes(v.file_size)} · {v.verification_status}
              </p>
            </div>
            <Button variant="ghost" size="icon-sm" aria-label="Open version" onClick={() => openFile(v).catch((e) => toast.error(e.message))}>
              <Eye />
            </Button>
          </li>
        ))}
      </ul>
      {data?.restricted && <p className="text-xs text-muted-foreground">Previous versions are visible to the Team Manager and Management Operator only.</p>}
    </>
  )
}

export function DocumentsTab() {
  const { lead } = useOutletContext()
  const { can } = useAuth()
  const { now } = useClock()
  const { data: lookups } = useLookups()
  const [filters, setFilters] = useState({ document_type: '', status: '', include_archived: '' })
  const [search, setSearch] = useState('')
  const debounced = useDebounced(search)
  const [selected, setSelected] = useState([])
  const [panel, setPanel] = useState({ open: false, replacing: null })
  const [dialog, setDialog] = useState({ type: null, doc: null })
  const { data, isLoading } = useLeadDocuments(lead.lead_id, { ...filters, search: debounced })
  const archive = useApiMutation((doc) => api.post(`/documents/${doc.document_id}/archive`, {}), {
    success: 'Document archived',
    onSuccess: () => setDialog({ type: null, doc: null }),
  })
  const manage = can('documents.manage')
  const docs = data?.data ?? []

  const run = (fn) => (doc) => fn(doc).catch((e) => toast.error(e.message))
  const view = run(openFile)
  const download = run(downloadFile)

  return (
    <SectionCard
      title="Lead Documents"
      actions={
        manage && (
          <Button size="sm" onClick={() => setPanel({ open: true, replacing: null })}>
            <Upload /> Upload Document
          </Button>
        )
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <NativeSelect aria-label="Document type" className="w-44" value={filters.document_type} onChange={(e) => setFilters((f) => ({ ...f, document_type: e.target.value }))}>
          <option value="">All Document Types</option>
          {lookups?.document_types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Status" className="w-36" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
          <option value="">All Statuses</option>
          {VERIFICATION_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </NativeSelect>
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search documents…" className="pl-8" aria-label="Search documents" />
        </div>
        {can('documents.view_archived') && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Checkbox checked={filters.include_archived === 'true'} onCheckedChange={(v) => setFilters((f) => ({ ...f, include_archived: v === true ? 'true' : '' }))} />
            Show archived
          </label>
        )}
        {selected.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => docs.filter((d) => selected.includes(d.document_id)).forEach(download)}>
            <Download /> Download {selected.length}
          </Button>
        )}
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : !docs.length ? (
        <EmptyState title="No documents" description="Upload ID, education and application documents for this lead." />
      ) : (
        <Table>
          <TableHeader className="bg-muted/50 text-[11px] tracking-wide uppercase [&_th]:leading-tight [&_th]:whitespace-normal">
            <TableRow>
              <TableHead className="w-8">
                <Checkbox
                  aria-label="Select all"
                  checked={selected.length === docs.length}
                  onCheckedChange={(v) => setSelected(v === true ? docs.map((d) => d.document_id) : [])}
                />
              </TableHead>
              <TableHead>Document Name</TableHead>
              <TableHead>Document Type</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Uploaded By</TableHead>
              <TableHead>Uploaded On</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docs.map((doc) => {
              const Icon = doc.mime_type.startsWith('image/') ? FileImage : FileText
              return (
                <TableRow key={doc.document_id} className="text-[13px]">
                  <TableCell>
                    <Checkbox
                      aria-label={`Select ${doc.document_title}`}
                      checked={selected.includes(doc.document_id)}
                      onCheckedChange={(v) => setSelected((s) => (v === true ? [...s, doc.document_id] : s.filter((id) => id !== doc.document_id)))}
                    />
                  </TableCell>
                  <TableCell>
                    <button type="button" onClick={() => view(doc)} className="flex items-center gap-2 text-left hover:text-brand-600">
                      <Icon className="size-5 shrink-0 text-brand-500" />
                      <span>
                        <span className="block max-w-48 truncate font-medium">{doc.original_filename}</span>
                        <span className="block text-[11px] text-muted-foreground">{formatBytes(doc.file_size)}</span>
                      </span>
                    </button>
                  </TableCell>
                  <TableCell>
                    <Pill tone="purple" className="normal-case">
                      {doc.document_type}
                    </Pill>
                  </TableCell>
                  <TableCell>v{doc.version_number}</TableCell>
                  <TableCell>{doc.uploader?.short_name}</TableCell>
                  <TableCell className="whitespace-normal">{formatDate(doc.uploaded_at)}</TableCell>
                  <TableCell className="whitespace-normal">{formatDate(doc.expiry_date)}</TableCell>
                  <TableCell>
                    <DocStatus doc={doc} now={now} />
                    {doc.verification_remarks && <p className="mt-1 max-w-40 text-[11px] text-muted-foreground">{doc.verification_remarks}</p>}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" aria-label="View" onClick={() => view(doc)}>
                        <Eye />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Download" onClick={() => download(doc)}>
                        <Download />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label="More">
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {can('documents.verify') && !doc.is_archived && <DropdownMenuItem onSelect={() => setDialog({ type: 'verify', doc })}>Verify / reject</DropdownMenuItem>}
                          {manage && !doc.is_archived && <DropdownMenuItem onSelect={() => setPanel({ open: true, replacing: doc })}>Replace (new version)</DropdownMenuItem>}
                          <DropdownMenuItem onSelect={() => setDialog({ type: 'versions', doc })}>Version history</DropdownMenuItem>
                          {manage && !doc.is_archived && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => setDialog({ type: 'archive', doc })}>
                                Archive
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">Showing {docs.length} documents</p>

      <UploadPanel lead={lead} replacing={panel.replacing} open={panel.open} onOpenChange={(o) => !o && setPanel({ open: false, replacing: null })} />

      <Dialog open={!!dialog.type} onOpenChange={(o) => !o && setDialog({ type: null, doc: null })}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dialog.type === 'verify' && 'Verify document'}
              {dialog.type === 'versions' && 'Version history'}
              {dialog.type === 'archive' && 'Archive document?'}
            </DialogTitle>
            <DialogDescription>{dialog.doc?.document_title}</DialogDescription>
          </DialogHeader>
          {dialog.type === 'verify' && <VerifyDialog doc={dialog.doc} onOpenChange={(o) => !o && setDialog({ type: null, doc: null })} />}
          {dialog.type === 'versions' && <VersionsList doc={dialog.doc} />}
          {dialog.type === 'archive' && (
            <>
              <p className="text-sm text-muted-foreground">The document is hidden from the list but kept for audit. Only the Team Manager and Management Operator can view archived documents.</p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialog({ type: null, doc: null })}>
                  Cancel
                </Button>
                <Button variant="destructive" disabled={archive.isPending} onClick={() => archive.mutate(dialog.doc)}>
                  Archive
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </SectionCard>
  )
}
