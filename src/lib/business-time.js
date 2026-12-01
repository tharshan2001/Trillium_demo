import { TZDate } from '@date-fns/tz'
import { addDays, format, getDay, setHours, setMinutes, setSeconds, setMilliseconds } from 'date-fns'
import { TIME_ZONE } from './constants'

/**
 * Business calendar used for lead follow-up reminders (SRS §3.3.5).
 * Hours are interpreted in America/Toronto and DST changes are handled by TZDate.
 */
export const DEFAULT_BUSINESS_CALENDAR = {
  openHour: 9,
  closeHour: 17,
  workDays: [1, 2, 3, 4, 5],
  // Ontario statutory holidays (subset used by TVI) – editable in the Admin Portal later.
  holidays: [
    '2026-12-25', '2026-12-28', '2027-01-01', '2027-02-15', '2027-03-26',
    '2027-05-24', '2027-07-01', '2027-08-02', '2027-09-06', '2027-10-11', '2027-12-27', '2027-12-28',
  ],
}

const toZone = (date) => new TZDate(new Date(date).getTime(), TIME_ZONE)

const atTime = (d, hour) => setMilliseconds(setSeconds(setMinutes(setHours(d, hour), 0), 0), 0)

export function isBusinessDay(date, cal = DEFAULT_BUSINESS_CALENDAR) {
  const d = toZone(date)
  return cal.workDays.includes(getDay(d)) && !cal.holidays.includes(format(d, 'yyyy-MM-dd'))
}

/** First instant at or after `date` that falls inside business hours. */
export function nextBusinessInstant(date, cal = DEFAULT_BUSINESS_CALENDAR) {
  let d = toZone(date)
  for (let guard = 0; guard < 60; guard++) {
    if (isBusinessDay(d, cal)) {
      const open = atTime(d, cal.openHour)
      const close = atTime(d, cal.closeHour)
      if (d < open) return open
      if (d < close) return d
    }
    d = atTime(addDays(d, 1), cal.openHour)
  }
  return d
}

export function addBusinessHours(date, hours, cal = DEFAULT_BUSINESS_CALENDAR) {
  let cur = nextBusinessInstant(date, cal)
  let remaining = hours * 60 * 60 * 1000
  for (let guard = 0; guard < 400; guard++) {
    const close = atTime(cur, cal.closeHour)
    const available = close.getTime() - cur.getTime()
    if (remaining <= available) return new Date(cur.getTime() + remaining)
    remaining -= available
    cur = nextBusinessInstant(new Date(close.getTime() + 1000), cal)
  }
  return new Date(cur.getTime())
}

/** Same clock time `days` business days later (clamped into business hours). */
export function addBusinessDays(date, days, cal = DEFAULT_BUSINESS_CALENDAR) {
  let cur = nextBusinessInstant(date, cal)
  let added = 0
  while (added < days) {
    cur = addDays(cur, 1)
    if (isBusinessDay(cur, cal)) added++
  }
  return new Date(nextBusinessInstant(cur, cal).getTime())
}

export function startOfBusinessDay(date, cal = DEFAULT_BUSINESS_CALENDAR) {
  return new Date(atTime(toZone(date), cal.openHour).getTime())
}

export function torontoDateKey(date) {
  return format(toZone(date), 'yyyy-MM-dd')
}
