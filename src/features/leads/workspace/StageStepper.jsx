import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { STAGES } from '@/lib/constants'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const PATH = STAGES.filter((s) => !['DEFERRED', 'LOST', 'INACTIVE'].includes(s.stage_code))
const CLOSED_COPY = {
  DEFERRED: 'Deferred',
  LOST: 'Closed as lost',
  INACTIVE: 'Inactive',
}

/** The admissions journey as a path: done (ink), current (red), still to come (light). */
export function StageStepper({ lead, canChange, onSelect }) {
  const code = lead.stage.stage_code
  const closed = CLOSED_COPY[code]
  const currentIndex = PATH.findIndex((s) => s.stage_code === code)

  return (
    <div className="grid gap-2">
      {closed && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-ink-50 px-4 py-2 text-sm">
          <span className="font-medium">{closed}</span>
          <span className="text-muted-foreground">
            {lead.lost_reason?.reason_name ?? lead.deferral_reason ?? lead.inactivity_reason ?? ''}
            {lead.review_date && ` · Review ${formatDate(lead.review_date)}`}
          </span>
          {canChange && (
            <Button size="xs" variant="outline" className="ml-auto bg-white" onClick={() => onSelect()}>
              Reopen lead
            </Button>
          )}
        </div>
      )}
      <ol className={cn('grid grid-cols-10 gap-1.5', closed && 'opacity-50')} aria-label="Admissions stage">
        {PATH.map((stage, i) => {
          const done = currentIndex > -1 && i < currentIndex
          const current = i === currentIndex
          const Tag = canChange && !current ? 'button' : 'div'
          return (
            <li key={stage.stage_code} className="min-w-0">
              <Tag
                type={Tag === 'button' ? 'button' : undefined}
                onClick={Tag === 'button' ? () => onSelect(stage.stage_code) : undefined}
                aria-current={current ? 'step' : undefined}
                title={Tag === 'button' ? `Move to ${stage.stage_name}` : stage.stage_name}
                className={cn('group flex w-full flex-col gap-1.5 rounded-md text-left', Tag === 'button' && 'hover:opacity-80')}
              >
                <span
                  className={cn('h-1.5 w-full rounded-full', current ? 'bg-brand-500' : done ? 'bg-brand-200' : 'bg-ink-100 group-hover:bg-ink-200')}
                  aria-hidden
                />
                <span
                  className={cn(
                    'flex items-start gap-1 text-xs leading-tight',
                    current ? 'font-semibold text-foreground' : done ? 'text-ink-700' : 'text-muted-foreground',
                  )}
                >
                  {done && <Check className="mt-px size-3 shrink-0" aria-label="Done" />}
                  <span className="line-clamp-2">{stage.stage_name}</span>
                </span>
              </Tag>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
