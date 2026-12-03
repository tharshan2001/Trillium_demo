import { useState } from 'react'
import { faker } from '@faker-js/faker'
import { Clock, FlaskConical, Globe, RotateCcw, Repeat } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { api } from '@/lib/api-client'
import { INTAKES } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { useApiMutation, useClock } from '@/lib/query'

const WEBSITE_API_KEY = 'tvi-website-demo-key'

/**
 * Demo-only controls: shift the clock to show follow-up reminders and
 * escalations, simulate a website lead submission, and reset the seed data.
 * Not part of the production portal.
 */
export function DemoTools() {
  const { now, offset } = useClock()
  const [lastSubmission, setLastSubmission] = useState(null)

  const clock = useApiMutation((body) => api.post('/demo/clock', body), {
    success: (data) => `Demo clock: ${formatDateTime(data.now)}`,
  })
  const reset = useApiMutation(() => api.post('/demo/reset'), { success: 'Demo data reset' })

  const submitWebsiteLead = useApiMutation(
    ({ payload, key }) =>
      api.post('/public/leads', payload, { headers: { 'X-Api-Key': WEBSITE_API_KEY, 'Idempotency-Key': key } }),
    {
      onSuccess: (data) => {
        if (data.status === 'duplicate_submission') {
          toast.info(`Same submission received again – no duplicate created (${data.lead_number}).`)
        } else {
          toast.success(`Website lead captured: ${data.lead_number}. Assigned to the Team Manager.`)
        }
      },
      onError: (error) => toast.error(error.message),
    },
  )

  const simulateLead = () => {
    const first = faker.person.firstName()
    const last = faker.person.lastName()
    const payload = {
      first_name: first,
      last_name: last,
      email: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '') + '@email.com',
      phone_number: `+1 416 555 ${faker.string.numeric(4)}`,
      preferred_contact_method: 'Email',
      program_id: faker.number.int({ min: 1, max: 9 }),
      lead_source_id: 10,
      preferred_start_date: faker.helpers.arrayElement(INTAKES).start_date,
      residential_status: faker.helpers.arrayElement(['Citizen', 'Permanent Resident', 'International Student']),
      consent_status: 'Consented',
      notes: 'Submitted through the TVI website inquiry form.',
    }
    const key = crypto.randomUUID()
    setLastSubmission({ payload, key })
    submitWebsiteLead.mutate({ payload, key })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <FlaskConical className="text-brand-500" />
          <span className="hidden sm:inline">Demo</span>
          {offset !== 0 && <span className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-800">clock shifted</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Demo clock (Toronto): <span className="font-medium text-foreground">{formatDateTime(now)}</span>
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => clock.mutate({ advance_hours: 1 })}>
          <Clock /> Advance 1 hour
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => clock.mutate({ advance_business_days: 1 })}>
          <Clock /> Advance 1 business day
        </DropdownMenuItem>
        <DropdownMenuItem disabled={offset === 0} onSelect={() => clock.mutate({ reset: true })}>
          <RotateCcw /> Reset clock to now
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={simulateLead}>
          <Globe /> Simulate website lead (API)
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!lastSubmission} onSelect={() => lastSubmission && submitWebsiteLead.mutate(lastSubmission)}>
          <Repeat /> Resend last submission
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => reset.mutate()}>
          <RotateCcw /> Reset demo data
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
