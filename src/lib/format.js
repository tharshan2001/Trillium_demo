import { TZDate } from '@date-fns/tz'
import { differenceInCalendarDays, format } from 'date-fns'
import { TIME_ZONE } from './constants'

const zoned = (value) => new TZDate(new Date(value).getTime(), TIME_ZONE)

export function formatDate(value, pattern = 'MMM d, yyyy') {
  if (!value) return '—'
  return format(zoned(value), pattern)
}

export function formatDateTime(value) {
  if (!value) return '—'
  return format(zoned(value), 'MMM d, yyyy, h:mm a')
}

export function formatTime(value) {
  if (!value) return '—'
  return format(zoned(value), 'h:mm a')
}

/** "Just now", "15 min ago", "3 h ago", "Yesterday", or a date – relative to the (demo) clock. */
export function formatRelative(value, now = Date.now()) {
  if (!value) return '—'
  const diffMs = now - new Date(value).getTime()
  const minutes = Math.round(diffMs / 60_000)
  if (diffMs >= -5 * 60_000) {
    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${minutes} min ago`
    if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`
  } else if (-minutes < 24 * 60) {
    return -minutes < 60 ? `in ${-minutes} min` : `Today, ${formatTime(value)}`
  }
  const days = differenceInCalendarDays(zoned(now), zoned(value))
  if (days === 1) return 'Yesterday'
  if (days === -1) return `Tomorrow, ${formatTime(value)}`
  return formatDate(value)
}

/** Short due label for task lists: "Overdue · Nov 30", "Today 3:30 PM", "Tomorrow", "Dec 4". */
export function formatDue(value, now = Date.now()) {
  if (!value) return '—'
  const due = new Date(value).getTime()
  const days = differenceInCalendarDays(zoned(value), zoned(now))
  if (due < now) return days === 0 ? `Overdue · ${formatTime(value)}` : `Overdue · ${formatDate(value, 'MMM d')}`
  if (days === 0) return `Today ${formatTime(value)}`
  if (days === 1) return `Tomorrow ${formatTime(value)}`
  return formatDate(value, 'EEE, MMM d')
}

export const isSameTorontoDay = (a, b) => differenceInCalendarDays(zoned(a), zoned(b)) === 0

/** Value for <input type="datetime-local"> in Toronto time. */
export function toDateTimeInput(value) {
  if (!value) return ''
  return format(zoned(value), "yyyy-MM-dd'T'HH:mm")
}

/** Parse a Toronto-local datetime-local value back to an ISO string. */
export function fromDateTimeInput(value) {
  if (!value) return null
  const [datePart, timePart = '00:00'] = value.split('T')
  const [y, m, d] = datePart.split('-').map(Number)
  const [hh, mm] = timePart.split(':').map(Number)
  return new TZDate(y, m - 1, d, hh, mm, TIME_ZONE).toISOString()
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export const greeting = (now = Date.now()) => {
  const hour = Number(format(zoned(now), 'H'))
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
