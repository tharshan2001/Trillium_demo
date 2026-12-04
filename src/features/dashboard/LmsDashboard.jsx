import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, Award, Clock, TrendingUp, TriangleAlert, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DetailRow, ErrorBlock, LoadingBlock, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { formatDate, formatRelative } from '@/lib/format'
import { useClock } from '@/lib/query'
import { cn } from '@/lib/utils'
import { StatCard } from './parts'

const RISK_STYLES = {
  Critical: 'border-red-200 bg-red-50 text-red-800',
  High: 'border-amber-200 bg-amber-50 text-amber-800',
  Moderate: 'border-amber-200 bg-amber-50 text-amber-800',
}

function sessionState(session, nowTime) {
  if (nowTime >= session.end_time) return 'Completed'
  if (nowTime >= session.start_time) return 'In Progress'
  return 'Upcoming'
}

const clockTime = (value) => {
  const [hours, minutes] = value.split(':').map(Number)
  return `${String(hours % 12 || 12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`
}

function indicatorText(learner) {
  const names = learner.indicators.join(', ')
  return `${names} · Attendance: ${learner.attendance}%`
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
        <h1 className="text-2xl font-bold">LMS Dashboard</h1>
        <p className="text-sm text-muted-foreground">Welcome back, {user.name}! Manage learning operations across all programs. · {formatDate(now, 'EEEE, MMMM d, yyyy')}</p>
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Active Learners" value={data.summary.active_learners} icon={Users} hint="Across all programs" />
            <StatCard label="Course Completion" value={`${data.summary.course_completion}%`} icon={TrendingUp} tone="green" progress={data.summary.course_completion} hint="Overall this cohort" />
            <StatCard label="Overdue Training" value={data.summary.overdue_training} icon={TriangleAlert} hint="Requires follow-up" />
            <StatCard label="Certifications Issued" value={data.summary.certifications_issued} icon={Award} hint="This month" />
          </div>

          <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <SectionCard title="TODAY'S SESSIONS" icon={Clock}>
              <ul className="divide-y">
                {data.sessions.map((s) => (
                  <li key={s.session_id} className="flex items-center gap-4 py-3">
                    <span className="w-24 shrink-0 rounded-lg bg-brand-50 py-2 text-center text-xs font-semibold text-brand-600 tabular-nums">{clockTime(s.start_time)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {s.title} – {s.cohort}
                      </p>
                      <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                        {s.instructor} · {s.classroom} · <Users className="size-3" /> {s.student_count}
                      </p>
                    </div>
                    <Button size="sm" onClick={() => setSession(s)}>
                      View
                    </Button>
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard title="AT-RISK LEARNERS" icon={TriangleAlert}>
              <ul className="grid gap-3">
                {data.at_risk.slice(0, 5).map((learner) => (
                  <li key={learner.learner_id} className={cn('rounded-lg border p-3', RISK_STYLES[learner.risk_level])}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{learner.student_name}</p>
                      <span className="text-xs font-semibold">{learner.risk_level}</span>
                    </div>
                    <p className="text-xs">{learner.program}</p>
                    <p className="text-xs">{indicatorText(learner)}</p>
                  </li>
                ))}
              </ul>
              {data.at_risk.length > 5 && <p className="mt-2 text-xs text-muted-foreground">Showing 5 of {data.at_risk.length} at-risk learners</p>}
            </SectionCard>
          </div>

          <SectionCard title="RECENT ACTIVITY" icon={Activity}>
            <ul className="grid gap-3">
              {data.recent_activity.map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', a.type === 'attendance_flag' ? 'bg-red-600' : 'bg-emerald-500')} aria-hidden />
                  <span className="text-[13px]">
                    <span className="font-medium">{a.student_name}</span> — {a.summary.replace(/^(was )?/, '').replace(/^./, (c) => c.toUpperCase())}
                    <span className="block text-xs text-muted-foreground">
                      {a.cohort} · {formatRelative(a.occurred_at, now)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>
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
