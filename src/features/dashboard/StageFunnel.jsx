import { Link } from 'react-router'
import { SectionCard } from '@/components/common/layout'
import { cn } from '@/lib/utils'

const CLOSED = ['DEFERRED', 'LOST', 'INACTIVE']

function Column({ stage, muted, max }) {
  return (
    <li className="min-w-0">
      <Link
        to={`/leads?stage_id=${stage.stage_id}`}
        className="group flex h-full flex-col items-stretch gap-1.5 rounded-md p-1.5 hover:bg-muted/70"
        aria-label={`${stage.stage_name}: ${stage.count} leads`}
      >
        <span className="tabular text-lg leading-none font-semibold">{stage.count}</span>
        <span className="flex h-14 items-end" aria-hidden>
          <span
            className={cn('w-full rounded-sm transition-colors', muted ? 'bg-brand-100 group-hover:bg-brand-200' : 'bg-brand-500 group-hover:bg-brand-600')}
            style={{ height: `${Math.max(4, (stage.count / max) * 100)}%` }}
          />
        </span>
        <span className="line-clamp-2 min-h-8 text-xs leading-tight text-muted-foreground group-hover:text-foreground">{stage.stage_name}</span>
      </Link>
    </li>
  )
}

/**
 * The whole 13-stage pipeline in one row: bar height shows volume per stage.
 * Active stages read left to right; closed outcomes sit apart on the right.
 */
export function StageFunnel({ stages, total }) {
  const open = stages.filter((s) => !CLOSED.includes(s.stage_code))
  const closed = stages.filter((s) => CLOSED.includes(s.stage_code))
  const max = Math.max(1, ...stages.map((s) => s.count))

  return (
    <SectionCard title="Admissions pipeline" description={`${total} leads across 13 stages`} bodyClassName="pt-2">
      <div className="scrollbar-thin overflow-x-auto">
        <div className="flex min-w-[880px] gap-4">
          <ol className="grid flex-1 grid-cols-10 gap-1">
            {open.map((stage) => (
              <Column key={stage.stage_id} stage={stage} max={max} />
            ))}
          </ol>
          <div className="w-px shrink-0 bg-border" aria-hidden />
          <ol className="grid w-[24%] grid-cols-3 gap-1" aria-label="Closed outcomes">
            {closed.map((stage) => (
              <Column key={stage.stage_id} stage={stage} max={max} muted />
            ))}
          </ol>
        </div>
      </div>
    </SectionCard>
  )
}
