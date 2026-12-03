import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Award, BookCheck, BookOpen, CalendarClock, ClipboardCheck, GraduationCap, History, TriangleAlert, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Pill } from '@/components/common/badges'
import { DetailRow, ErrorBlock, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDate, formatRelative, greeting } from '@/lib/format'
import { useClock } from '@/lib/query'
import { cn } from '@/lib/utils'
import { SimpleTable, StatCard } from './parts'

const RISK_TONES = { High: 'red', Medium: 'yellow', Low: 'neutral' }
const ACTIVITY_ICONS = {
  module_completed: BookCheck,
  assessment_submitted: ClipboardCheck,
  certificate_issued: Award,
  attendance_flag: TriangleAlert,
  grade_posted: GraduationCap,
}

function sessionState(session, nowTime) {
  if (nowTime >= session.end_time) return 'Completed'
  if (nowTime >= session.start_time) return 'In Progress'
  return 'Upcoming'
}

/** SRS §3.2.3 – LMS Manager dashboard. */
export function LmsDashboard() {
  const { user } = useAuth()
  const { now } = useClock()
  const [session, setSession] = useState(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'lms'],
    queryFn: () => api.get('/dashboard/lms'),
    refetchInterval: 60_000,
  })
  const nowTime = formatDate(now, 'HH:mm')

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-bold">
          {greeting(now)}, {user.name}
        </h1>
        <p className="text-sm text-muted-foreground">Here is today's learning operations overview · {formatDate(now, 'EEEE, MMMM d, yyyy')}</p>
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Active Learners" value={data.summary.active_learners} icon={Users} />
            <StatCard label="Course Completion" value={`${data.summary.course_completion}%`} icon={BookOpen} hint="Average across active courses" />
            <StatCard label="Overdue Training" value={data.summary.overdue_training} icon={TriangleAlert} tone="red" />
            <StatCard label="Certifications Issued" value={data.summary.certifications_issued} icon={Award} hint="This term" />
          </div>

          <SectionCard title="TODAY'S SESSIONS" icon={CalendarClock} description={`${data.sessions.length} sessions scheduled`} bodyClassName="p-2">
            <SimpleTable
              rowKey="session_id"
              rows={data.sessions}
              columns={[
                { key: 'time', label: 'Time', className: 'whitespace-nowrap tabular-nums', render: (s) => `${s.start_time} – ${s.end_time}` },
                { key: 'title', label: 'Session', render: (s) => <span className="font-medium">{s.title}</span> },
                { key: 'cohort', label: 'Cohort', className: 'whitespace-nowrap' },
                { key: 'instructor', label: 'Instructor', className: 'whitespace-nowrap' },
                { key: 'classroom', label: 'Classroom', className: 'whitespace-nowrap' },
                { key: 'student_count', label: 'Students', className: 'text-right tabular-nums' },
                {
                  key: 'state',
                  label: 'Status',
                  render: (s) => {
                    const state = sessionState(s, nowTime)
                    return <Pill tone={state === 'In Progress' ? 'blue' : state === 'Completed' ? 'green' : 'neutral'}>{state}</Pill>
                  },
                },
                {
                  key: 'view',
                  label: '',
                  className: 'text-right',
                  render: (s) => (
                    <Button size="xs" variant="outline" onClick={() => setSession(s)}>
                      View
                    </Button>
                  ),
                },
              ]}
            />
          </SectionCard>

          <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <SectionCard title="AT-RISK LEARNERS" icon={TriangleAlert} description="Based on attendance, assessments and grade trends" bodyClassName="p-2">
              <SimpleTable
                rowKey="learner_id"
                rows={data.at_risk}
                columns={[
                  { key: 'student_name', label: 'Student', render: (r) => <span className="font-medium whitespace-nowrap">{r.student_name}</span> },
                  { key: 'program', label: 'Program' },
                  { key: 'risk_level', label: 'Risk', render: (r) => <Pill tone={RISK_TONES[r.risk_level]}>{r.risk_level}</Pill> },
                  {
                    key: 'indicators',
                    label: 'Indicators',
                    render: (r) => (
                      <span className="flex flex-wrap gap-1">
                        {r.indicators.map((i) => (
                          <span key={i} className="rounded bg-muted px-1.5 py-0.5 text-[11px] whitespace-nowrap">
                            {i === 'Low attendance' ? `${i} (${r.attendance}%)` : i === 'Declining academic performance' ? `Avg. grade ${r.average_grade}%` : i}
                          </span>
                        ))}
                      </span>
                    ),
                  },
                ]}
              />
            </SectionCard>

            <SectionCard title="RECENT ACTIVITY" icon={History}>
              <ul className="divide-y">
                {data.recent_activity.map((a) => {
                  const Icon = ACTIVITY_ICONS[a.type] ?? BookOpen
                  return (
                    <li key={a.id} className="flex items-start gap-3 py-2.5 text-[13px]">
                      <Icon className={cn('mt-0.5 size-5 shrink-0', a.type === 'attendance_flag' ? 'text-red-600' : 'text-brand-500')} />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{a.student_name}</span> {a.summary}
                        <span className="block text-[11px] text-muted-foreground">{a.cohort}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatRelative(a.occurred_at, now)}</span>
                    </li>
                  )
                })}
              </ul>
            </SectionCard>
          </div>
        </div>
      )}

      <Dialog open={!!session} onOpenChange={(o) => !o && setSession(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{session?.title}</DialogTitle>
            <DialogDescription>Session details. Full scheduling is covered by SRS §3.4.4.</DialogDescription>
          </DialogHeader>
          {session && (
            <dl className="grid gap-2">
              <DetailRow label="Time">
                {formatDate(now)} · {session.start_time} – {session.end_time}
              </DetailRow>
              <DetailRow label="Cohort">{session.cohort}</DetailRow>
              <DetailRow label="Module">{session.module}</DetailRow>
              <DetailRow label="Instructor">{session.instructor}</DetailRow>
              <DetailRow label="Classroom">{session.classroom}</DetailRow>
              <DetailRow label="Students">{session.student_count}</DetailRow>
              <DetailRow label="Status">{sessionState(session, nowTime)}</DetailRow>
            </dl>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
