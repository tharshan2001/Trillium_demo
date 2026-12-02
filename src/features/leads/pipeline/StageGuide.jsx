import { Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { STAGE_REQUIREMENTS, STAGES } from '@/lib/constants'

/** Plain-language reference for the 13 stages and what each one needs. */
export function StageGuide() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <Info /> How stages work
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[28rem] p-0">
        <div className="border-b px-4 py-3">
          <p className="text-sm font-semibold">Stage requirements</p>
          <p className="text-xs text-muted-foreground">A lead can only move to a stage once its requirement is met. Every move is recorded.</p>
        </div>
        <ol className="scrollbar-thin max-h-96 divide-y overflow-y-auto">
          {STAGES.map((s) => (
            <li key={s.stage_code} className="grid grid-cols-[150px_1fr] gap-3 px-4 py-2 text-sm">
              <span className="font-medium">{s.stage_name}</span>
              <span className="text-muted-foreground">{STAGE_REQUIREMENTS[s.stage_code]}</span>
            </li>
          ))}
        </ol>
      </PopoverContent>
    </Popover>
  )
}
