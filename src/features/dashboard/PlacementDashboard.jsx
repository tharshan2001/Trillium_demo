import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Clock, FileText, MapPin, SquareCheckBig, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Pill } from '@/components/common/badges'
import { DetailRow, ErrorBlock, LoadingBlock, SectionCard, UserAvatar } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { PROGRAMS } from '@/lib/constants'
import { formatDate } from '@/lib/format'
import { useApiMutation, useClock } from '@/lib/query'
import { cn } from '@/lib/utils'
import { StatCard } from './parts'

const STATUS_TONES = { 'Ready to Match': 'green', 'Missing Documents': 'red', Proposed: 'gray', Confirmed: 'gray' }
const programCode = (name) => PROGRAMS.find((p) => p.name === name)?.code ?? name

function remaining(days) {
  if (days < 0) return `${-days} day${days === -1 ? '' : 's'} late`
  return `${days} day${days === 1 ? '' : 's'}`
}

/** SRS §3.2.4 – Placement Coordinator dashboard. */
export function PlacementDashboard() {
  const { user } = useAuth()
  const { now } = useClock()
  const [student, setStudent] = useState(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'placement'],
    queryFn: () => api.get('/dashboard/placement'),
  })
  const received = useApiMutation((id) => api.post(`/dashboard/placement/documents/${id}/received`), { success: 'Document marked as received' })

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-bold">Placement Dashboard</h1>
        <p className="text-sm text-muted-foreground">Welcome back, {user.name}! Manage student placements across LTC &amp; RH facilities. · {formatDate(now, 'EEEE, MMMM d, yyyy')}</p>
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Awaiting Placement" value={data.summary.awaiting_placement} icon={Clock} hint="Students needing match" />
            <StatCard label="Ready to Place" value={data.summary.ready_to_place} icon={SquareCheckBig} tone="green" hint="All docs complete" />
            <StatCard label="Active Placements" value={data.summary.active_placements} icon={MapPin} hint="Currently placed" />
            <StatCard label="Missing Documents" value={data.summary.missing_documents} icon={TriangleAlert} hint="Blocking placement" />
          </div>

          <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <SectionCard title="ACTIVE PLACEMENT QUEUE">
              <ul className="divide-y">
                {data.queue.map((s) => (
                  <li key={s.student_id} className="flex items-center gap-3 py-3">
                    <UserAvatar name={s.student_name} className="bg-brand-50 text-brand-600" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{s.student_name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {programCode(s.program)} · {s.facility ? `${s.distance_km} km · ${s.facility.facility_name}` : 'Not assigned'}
                      </p>
                    </div>
                    <Pill tone={STATUS_TONES[s.status]} className="h-6 normal-case">
                      {s.status}
                    </Pill>
                    <button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => setStudent(s)}>
                      View
                    </button>
                  </li>
                ))}
              </ul>
              <Link to="/soon/students" className="mt-3 inline-block text-sm font-semibold text-brand-600 hover:underline">
                View All Students ({data.queue_total}) →
              </Link>
            </SectionCard>

            <SectionCard title="DOCUMENT DEADLINES" icon={FileText}>
              {data.document_deadlines.length ? (
                <ul className="grid gap-3">
                  {data.document_deadlines.map((d) => {
                    const urgent = d.remaining_days <= 7
                    return (
                      <li key={d.id} className={cn('rounded-lg border p-3', urgent ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50')}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold">{d.student_name}</p>
                          <span className={cn('text-xs font-semibold', urgent ? 'text-red-700' : 'text-amber-700')}>{remaining(d.remaining_days)}</span>
                        </div>
                        <p className="text-xs">{d.document}</p>
                        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          Due: {formatDate(d.due_date)}
                          <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => received.mutate(d.id)} disabled={received.isPending} aria-label={`Mark ${d.document} received for ${d.student_name}`}>
                            Mark received
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">All placement documents are in.</p>
              )}
            </SectionCard>
          </div>

          <SectionCard title="FACILITY AVAILABILITY SUMMARY">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {data.facilities.map((f) => (
                <li key={f.facility_id} className="rounded-lg border p-3">
                  <div className="flex justify-between gap-2">
                    <Pill tone="gray">{f.facility_type}</Pill>
                    <Pill tone={f.available ? 'green' : 'gray'} className="normal-case">
                      {f.available ? 'Active' : 'Full'}
                    </Pill>
                  </div>
                  <p className="mt-2 text-sm font-medium">{f.facility_name}</p>
                  <p className="text-xs text-muted-foreground">
                    Available: {f.available} · Active: {f.active_placements}
                  </p>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      )}

      <Dialog open={!!student} onOpenChange={(o) => !o && setStudent(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{student?.student_name}</DialogTitle>
            <DialogDescription>Placement summary. Full placement management is covered by SRS §3.7.8.</DialogDescription>
          </DialogHeader>
          {student && (
            <dl className="grid gap-2">
              <DetailRow label="Program">{student.program}</DetailRow>
              <DetailRow label="Status">{student.status}</DetailRow>
              <DetailRow label="Facility">{student.facility ? `${student.facility.facility_name} (${student.facility.facility_type})` : 'Not assigned'}</DetailRow>
              <DetailRow label="Distance">{student.distance_km ? `${student.distance_km} km` : '—'}</DetailRow>
              <DetailRow label="Placement hours">
                {student.hours_completed} / {student.hours_required}
              </DetailRow>
              <DetailRow label="Missing documents">{student.missing_documents}</DetailRow>
            </dl>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
