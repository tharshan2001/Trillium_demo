import { TZDate } from '@date-fns/tz'
import { differenceInCalendarDays, format, formatDistanceStrict } from 'date-fns'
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

/** "15 min ago", "Today", "Yesterday", or a date – relative to the (demo) clock. */
export function formatRelative(value, now = Date.now()) {
  if (!value) return '—'
  const diffMs = now - new Date(value).getTime()
  if (diffMs >= 0 && diffMs < 60 * 60 * 1000) {
    return `${formatDistanceStrict(new Date(value), new Date(now), { unit: 'minute' }).replace(' minutes', ' min').replace(' minute', ' min')} ago`
  }
  const days = differenceInCalendarDays(zoned(now), zoned(value))
  if (days === 0) return diffMs >= 0 ? 'Today' : `Today, ${formatTime(value)}`
  if (days === 1) return 'Yesterday'
  if (days === -1) return 'Tomorrow'
  return formatDate(value)
}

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
