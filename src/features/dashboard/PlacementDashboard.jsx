import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Building2, CalendarClock, CheckCircle2, FileWarning, Hourglass, ListChecks, MapPin, UserCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Pill } from '@/components/common/badges'
import { DetailRow, ErrorBlock, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDate, greeting } from '@/lib/format'
import { useApiMutation, useClock } from '@/lib/query'
import { SimpleTable, StatCard } from './parts'

const STATUS_TONES = { 'Awaiting Placement': 'yellow', 'Ready to Place': 'blue', Placed: 'purple', 'In Progress': 'green' }
const URGENCY_TONES = { Overdue: 'red', Urgent: 'orange', 'Due Soon': 'yellow', Upcoming: 'neutral' }
const AVAILABILITY_TONES = { Available: 'green', Limited: 'yellow', Full: 'red' }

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
        <h1 className="text-2xl font-bold">
          {greeting(now)}, {user.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          Student placements across Long-Term Care (LTC) and Retirement Home (RH) facilities · {formatDate(now, 'EEEE, MMMM d, yyyy')}
        </p>
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Awaiting Placement" value={data.summary.awaiting_placement} icon={Hourglass} />
            <StatCard label="Ready to Place" value={data.summary.ready_to_place} icon={UserCheck} />
            <StatCard label="Active Placements" value={data.summary.active_placements} icon={MapPin} />
            <StatCard label="Missing Documents" value={data.summary.missing_documents} icon={FileWarning} tone="red" />
          </div>

          <SectionCard
            title="ACTIVE PLACEMENT QUEUE"
            icon={ListChecks}
            actions={
              <Link to="/soon/students" className="text-xs font-semibold text-brand-600 hover:underline">
                View All Students ({data.queue_total}) ›
              </Link>
            }
            bodyClassName="p-2"
          >
            <SimpleTable
              rowKey="student_id"
              rows={data.queue}
              columns={[
                { key: 'student_name', label: 'Student', render: (s) => <span className="font-medium whitespace-nowrap">{s.student_name}</span> },
                { key: 'program', label: 'Program' },
                {
                  key: 'assignment',
                  label: 'Placement / Distance',
                  render: (s) =>
                    s.facility ? (
                      <span>
                        {s.facility.facility_name} <span className="text-muted-foreground">· {s.distance_km} km</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Not assigned</span>
                    ),
                },
                { key: 'status', label: 'Status', render: (s) => <Pill tone={STATUS_TONES[s.status]}>{s.status}</Pill> },
                {
                  key: 'view',
                  label: '',
                  className: 'text-right',
                  render: (s) => (
                    <Button size="xs" variant="outline" onClick={() => setStudent(s)}>
                      View
                    </Button>
                  ),
                },
              ]}
            />
          </SectionCard>

          <div className="grid gap-4 xl:grid-cols-2">
            <SectionCard title="DOCUMENT DEADLINES" icon={CalendarClock} description={`${data.document_deadlines.length} outstanding`} bodyClassName="p-2">
              <SimpleTable
                rowKey="id"
                rows={data.document_deadlines}
                empty="All placement documents are in"
                columns={[
                  { key: 'student_name', label: 'Student', render: (d) => <span className="font-medium whitespace-nowrap">{d.student_name}</span> },
                  { key: 'document', label: 'Required document' },
                  { key: 'due_date', label: 'Due', className: 'whitespace-nowrap', render: (d) => formatDate(d.due_date) },
                  {
                    key: 'remaining',
                    label: 'Remaining',
                    className: 'whitespace-nowrap',
                    render: (d) => (
                      <span className="flex items-center gap-1.5">
                        <span className="tabular-nums">{d.remaining_days < 0 ? `${-d.remaining_days}d late` : `${d.remaining_days}d`}</span>
                        <Pill tone={URGENCY_TONES[d.urgency]}>{d.urgency}</Pill>
                      </span>
                    ),
                  },
                  {
                    key: 'action',
                    label: '',
                    className: 'text-right',
                    render: (d) => (
                      <Button size="xs" variant="ghost" onClick={() => received.mutate(d.id)} disabled={received.isPending} aria-label={`Mark ${d.document} received for ${d.student_name}`}>
                        <CheckCircle2 /> Received
                      </Button>
                    ),
                  },
                ]}
              />
            </SectionCard>

            <SectionCard title="FACILITY AVAILABILITY" icon={Building2} bodyClassName="p-2">
              <SimpleTable
                rowKey="facility_id"
                rows={data.facilities}
                columns={[
                  { key: 'facility_name', label: 'Facility', render: (f) => <span className="font-medium">{f.facility_name}</span> },
                  { key: 'facility_type', label: 'Type', render: (f) => <Pill tone={f.facility_type === 'LTC' ? 'blue' : 'purple'}>{f.facility_type}</Pill> },
                  { key: 'available', label: 'Available', className: 'text-right tabular-nums' },
                  { key: 'active_placements', label: 'Active', className: 'text-right tabular-nums' },
                  { key: 'availability', label: 'Status', render: (f) => <Pill tone={AVAILABILITY_TONES[f.availability]}>{f.availability}</Pill> },
                ]}
              />
            </SectionCard>
          </div>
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
