import { addBusinessDays } from '@/lib/business-time'
import {
  APPLICATION_TYPES,
  CAMPUSES,
  COMMUNICATION_OUTCOMES,
  COMMUNICATION_TYPES,
  CONSENT_STATUSES,
  CONTACT_METHODS,
  DELIVERY_MODES,
  DOCUMENT_TYPES,
  INTAKES,
  LEAD_SOURCES,
  LOST_REASONS,
  PRIORITIES,
  PROGRAMS,
  RESIDENTIAL_STATUSES,
  STAGES,
  TASK_CATEGORIES,
  TASK_OUTCOMES,
} from '@/lib/constants'
import { getDb, now, nowIso, resetDb } from '../db'
import { readBody, requireUser, route } from '../http'
import { runReminders } from '../reminder-engine'
import { publicUser } from '../services'

export const systemHandlers = [
  route.get('/lookups', ({ request }) => {
    requireUser(request)
    const db = getDb()
    return {
      stages: STAGES,
      programs: PROGRAMS,
      lead_sources: LEAD_SOURCES,
      intakes: INTAKES,
      campuses: CAMPUSES,
      delivery_modes: DELIVERY_MODES,
      application_types: APPLICATION_TYPES,
      contact_methods: CONTACT_METHODS,
      consent_statuses: CONSENT_STATUSES,
      residential_statuses: RESIDENTIAL_STATUSES,
      priorities: PRIORITIES,
      task_categories: TASK_CATEGORIES,
      task_outcomes: TASK_OUTCOMES,
      communication_types: COMMUNICATION_TYPES,
      communication_outcomes: COMMUNICATION_OUTCOMES,
      lost_reasons: LOST_REASONS,
      document_types: DOCUMENT_TYPES,
      staff: db.users.filter((u) => ['TVI_TEAM', 'TVI_TEAM_MANAGER'].includes(u.role) && u.is_active).map(publicUser),
      team_manager_id: db.settings.team_manager_id,
    }
  }),

  /* ------------------------------------------------ notifications */
  route.get('/notifications', ({ request }) => {
    const user = requireUser(request)
    const rows = getDb()
      .notifications.filter((n) => n.user_id === user.user_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
    return { data: rows.slice(0, 50), unread_count: rows.filter((n) => !n.is_read).length }
  }),

  route.post('/notifications/read-all', ({ request }) => {
    const user = requireUser(request)
    getDb().notifications.forEach((n) => {
      if (n.user_id === user.user_id) n.is_read = true
    })
    return { ok: true }
  }),

  route.post('/notifications/:id/read', ({ request, params }) => {
    const user = requireUser(request)
    const row = getDb().notifications.find((n) => n.notification_id === Number(params.id) && n.user_id === user.user_id)
    if (row) row.is_read = true
    return { ok: true }
  }),

  /* ------------------------------------------------ demo tools */
  route.get('/demo/clock', ({ request }) => {
    requireUser(request)
    return { now: nowIso(), offset_ms: getDb().settings.clock_offset_ms }
  }),

  route.post('/demo/clock', async ({ request }) => {
    requireUser(request)
    const { advance_hours, advance_business_days, reset } = await readBody(request)
    const settings = getDb().settings
    if (reset) settings.clock_offset_ms = 0
    else if (advance_hours) settings.clock_offset_ms += Number(advance_hours) * 3_600_000
    else if (advance_business_days) {
      const target = addBusinessDays(now(), Number(advance_business_days), settings.business_calendar)
      settings.clock_offset_ms += target.getTime() - now().getTime()
    }
    runReminders({ force: true })
    return { now: nowIso(), offset_ms: settings.clock_offset_ms }
  }),

  route.post('/demo/reset', ({ request }) => {
    requireUser(request)
    resetDb()
    return { ok: true }
  }),
]
