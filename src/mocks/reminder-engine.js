import {
  addBusinessDays,
  addBusinessHours,
  isBusinessDay,
  startOfBusinessDay,
  torontoDateKey,
} from '@/lib/business-time'
import { STAGE_BY_ID } from '@/lib/constants'
import { getDb, now } from './db'
import { addActivity, createTask, fullName, isOpenTask, notify } from './services'

/**
 * Lead follow-up reminder rules (SRS §3.3.5 "Reminders for Lead follow-up").
 * Every trigger has a unique reference, so running the engine repeatedly never
 * creates duplicate tasks or notifications. Reminders are calculated in
 * America/Toronto business hours, skipping weekends and TVI holidays.
 */

const SEQUENCE_STAGES = ['NEW_LEAD', 'CONTACT_ATTEMPTED']
let lastRun = 0

export function runReminders({ force = false, silent = false } = {}) {
  const db = getDb()
  const current = now()
  const currentMs = current.getTime()
  if (!force && Math.abs(currentMs - lastRun) < 15_000) return
  lastRun = currentMs

  const cal = db.settings.business_calendar
  const managerId = db.settings.team_manager_id
  const escalationId = db.settings.escalation_recipient_id
  const log = db.reminder_log

  /**
   * Manager/operator alerts are batched per run: one notification per alert type
   * ("5 follow-ups overdue…") instead of one per lead, so a team inbox stays readable.
   */
  const batches = new Map()
  const queue = (userId, kind, title, detail, singleLink, listLink, type = 'warning') => {
    const key = `${userId}:${kind}`
    if (!batches.has(key)) batches.set(key, { userId, title, items: [], singleLink, listLink, type })
    const batch = batches.get(key)
    batch.items.push(detail)
    if (batch.items.length > 1) batch.singleLink = listLink
  }

  /** Fire `action` once per reference, as soon as `dueAt` has passed. */
  const once = (reference, dueAt, action) => {
    if (log[reference] || currentMs < dueAt.getTime()) return
    log[reference] = current.toISOString()
    if (!silent) action()
  }

  const commsByLead = new Map()
  for (const c of db.lead_communications) {
    if (!commsByLead.has(c.lead_id)) commsByLead.set(c.lead_id, [])
    commsByLead.get(c.lead_id).push(c)
  }

  for (const lead of db.leads) {
    const stage = STAGE_BY_ID[lead.current_stage_id].stage_code
    const name = fullName(lead)
    const link = `/leads/${lead.lead_id}`
    const received = new Date(lead.created_at)
    const comms = (commsByLead.get(lead.lead_id) ?? []).sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
    const firstAttempt = comms.find((c) => c.direction === 'Outbound')

    // 1. Assignment: the lead is still sitting with the Team Manager.
    if (stage === 'NEW_LEAD' && lead.assigned_to === managerId) {
      once(`unassigned-1h:${lead.lead_id}`, addBusinessHours(received, 1, cal), () =>
        queue(managerId, 'unassigned-1h', 'Lead still unassigned', `${name} has been waiting 1 business hour for a counsellor.`, link, '/leads?flag=unassigned'),
      )
      once(`unassigned-4h:${lead.lead_id}`, addBusinessHours(received, 4, cal), () =>
        queue(escalationId, 'unassigned-4h', 'Escalation: unassigned lead', `${name} is still unassigned after 4 business hours.`, link, '/leads?flag=unassigned', 'urgent'),
      )
    }

    // 2. First contact must be logged within 4 business hours of receiving the lead.
    if (stage === 'NEW_LEAD' && !firstAttempt && !lead.opted_out) {
      once(`first-contact:${lead.lead_id}`, addBusinessHours(received, 4, cal), () => {
        notify(lead.assigned_to, 'First contact overdue', `No contact attempt has been logged for ${name}.`, link, `first-contact:${lead.lead_id}`, 'warning')
        if (lead.assigned_to !== managerId) {
          queue(managerId, 'first-contact', 'First contact overdue', `${name} has had no contact attempt within 4 business hours.`, link, '/action-centre')
        }
      })
    }

    // 3. Unanswered-contact sequence, from the first recorded attempt until the lead responds.
    const responded = comms.some((c) => c.direction === 'Inbound' || ['Connected', 'Replied', 'Held'].includes(c.communication_outcome))
    if (firstAttempt && !responded && !lead.opted_out && SEQUENCE_STAGES.includes(stage)) {
      const start = new Date(firstAttempt.occurred_at)
      const sequence = [
        [1, 'seq-2', 'Second contact attempt'],
        [3, 'seq-3', 'Third contact attempt'],
        [7, 'seq-final', 'Final contact attempt'],
      ]
      for (const [days, key, subject] of sequence) {
        const trigger = addBusinessDays(start, days, cal)
        once(`${key}:${lead.lead_id}`, trigger, () => {
          createTask(
            lead,
            {
              subject,
              category: 'Call',
              due_at: addBusinessHours(trigger, 4, cal).toISOString(),
              creation_method: 'Automatic',
              reminder_reference: `${key}:${lead.lead_id}`,
              priority: key === 'seq-final' ? 'High' : 'Normal',
            },
            null,
          )
          notify(lead.assigned_to, subject, `${name} has not responded. A follow-up task was created.`, `${link}/follow-ups`, `${key}:${lead.lead_id}`)
        })
      }
      once(`seq-review:${lead.lead_id}`, addBusinessDays(start, 10, cal), () =>
        queue(managerId, 'seq-review', 'Review unresponsive lead', `${name} has not responded after the final attempt. Mark inactive or continue follow-up.`, link, '/leads?stage_id=2'),
      )
    }
  }

  // 4. Scheduled follow-up reminders and overdue escalation.
  const leadsById = new Map(db.leads.map((l) => [l.lead_id, l]))
  for (const task of db.follow_up_tasks) {
    if (!isOpenTask(task)) continue
    const lead = leadsById.get(task.lead_id)
    if (!lead) continue
    const due = new Date(task.due_at)
    const ref = `${task.task_id}@${task.due_at}`
    const link = `/leads/${lead.lead_id}/follow-ups`
    const name = fullName(lead)
    const notBefore = (date) => new Date(Math.max(date.getTime(), new Date(task.created_at).getTime()))

    once(`fu-soon:${ref}`, notBefore(new Date(due.getTime() - 60 * 60 * 1000)), () =>
      notify(task.assigned_to, 'Follow-up in 1 hour', `${task.subject} – ${name}`, link, `fu-soon:${ref}`),
    )
    once(`fu-due:${ref}`, due, () => notify(task.assigned_to, 'Follow-up due now', `${task.subject} – ${name}`, link, `fu-due:${ref}`))
    once(`fu-overdue:${ref}`, addBusinessHours(due, 2, cal), () =>
      notify(task.assigned_to, 'Follow-up overdue', `${task.subject} – ${name} is overdue.`, link, `fu-overdue:${ref}`, 'warning'),
    )
    once(`fu-manager:${ref}`, addBusinessDays(due, 1, cal), () =>
      queue(managerId, 'fu-manager', 'Follow-up overdue 1 business day', `${task.subject} – ${name}`, link, '/tasks?when=overdue&scope=team'),
    )
    once(`fu-escalate:${ref}`, addBusinessDays(due, 2, cal), () => {
      task.escalated_at = current.toISOString()
      addActivity(lead.lead_id, 'escalated', `Overdue follow-up escalated for manager review: ${task.subject}`, {
        related: { type: 'task', id: task.task_id },
      })
      queue(managerId, 'fu-escalate', 'Manager review required', `${task.subject} – ${name} is 2 business days overdue. Reassign or escalate.`, link, '/action-centre', 'urgent')
    })
  }

  if (!silent) {
    for (const batch of batches.values()) {
      const count = batch.items.length
      const body = count === 1 ? batch.items[0] : `${count} leads need attention – e.g. ${batch.items[0]}`
      notify(batch.userId, count === 1 ? batch.title : `${batch.title} (${count})`, body, batch.singleLink, null, batch.type)
    }
  }

  // 5. Daily manager summary at the start of each business day.
  if (isBusinessDay(current, cal)) {
    const dayKey = torontoDateKey(current)
    once(`daily:${dayKey}`, startOfBusinessDay(current, cal), () => {
      const unassigned = db.leads.filter((l) => l.assigned_to === managerId && STAGE_BY_ID[l.current_stage_id].stage_code === 'NEW_LEAD').length
      const open = db.follow_up_tasks.filter(isOpenTask)
      const overdue = open.filter((t) => new Date(t.due_at) < current).length
      const today = open.filter((t) => torontoDateKey(t.due_at) === dayKey).length
      notify(
        managerId,
        'Daily summary',
        `${unassigned} unassigned leads · ${overdue} overdue follow-ups · ${today} follow-ups due today.`,
        '/dashboard',
        `daily:${dayKey}`,
      )
    })
  }
}
