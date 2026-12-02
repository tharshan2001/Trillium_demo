import { useState } from 'react'
import { format, parse } from 'date-fns'
import { CalendarDays, X } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { NativeSelect } from './form'

const toDate = (ymd) => (ymd ? parse(ymd, 'yyyy-MM-dd', new Date()) : undefined)

const TIME_SLOTS = Array.from({ length: (20 - 7) * 4 + 1 }, (_, i) => {
  const minutes = 7 * 60 + i * 15
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
  const mm = String(minutes % 60).padStart(2, '0')
  const h12 = ((Math.floor(minutes / 60) + 11) % 12) + 1
  return { value: `${hh}:${mm}`, label: `${h12}:${mm} ${minutes < 720 ? 'AM' : 'PM'}` }
})

/** Date field using the app's "MMM d, yyyy" format. Value is a `yyyy-MM-dd` string. */
export function DatePicker({ id, value, onChange, placeholder = 'Select a date', invalid, clearable = true, className, disabled }) {
  const [open, setOpen] = useState(false)
  const selected = toDate(value)
  return (
    <div className={cn('relative', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-invalid={invalid || undefined}
            className={cn(
              'flex h-8 w-full items-center gap-2 rounded-lg border border-input bg-background px-2.5 text-left text-sm transition-colors',
              'disabled:cursor-not-allowed disabled:bg-muted aria-invalid:border-destructive',
              !selected && 'text-muted-foreground',
            )}
          >
            <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
            <span className="flex-1 truncate">{selected ? format(selected, 'MMM d, yyyy') : placeholder}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected}
            onSelect={(date) => {
              onChange(date ? format(date, 'yyyy-MM-dd') : '')
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      {clearable && selected && !disabled && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground"
          aria-label="Clear date"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}

/** Date + time (15-minute slots, Toronto time). Value is a `yyyy-MM-ddTHH:mm` string. */
export function DateTimePicker({ id, value, onChange, invalid }) {
  const [datePart = '', timePart = '09:00'] = (value ?? '').split('T')
  const update = (d, t) => onChange(d ? `${d}T${t || '09:00'}` : '')
  return (
    <div className="grid grid-cols-[1fr_120px] gap-2">
      <DatePicker id={id} value={datePart} onChange={(d) => update(d, timePart)} invalid={invalid} clearable={false} />
      <NativeSelect aria-label="Time" value={timePart} onChange={(e) => update(datePart, e.target.value)} disabled={!datePart}>
        {!TIME_SLOTS.some((t) => t.value === timePart) && <option value={timePart}>{timePart}</option>}
        {TIME_SLOTS.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  )
}
