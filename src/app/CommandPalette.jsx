import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Keyboard, Plus, Search, User } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from '@/components/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { StageBadge } from '@/components/common/badges'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { useDebounced } from '@/lib/hooks'
import { NAV_ITEMS } from './nav'

const SHORTCUTS = [
  ['⌘ K', 'Open search and commands'],
  ['/', 'Focus the search box on the page'],
  ['N', 'Add a new lead'],
  ['G then D', 'Go to Dashboard'],
  ['G then T', 'Go to My Tasks'],
  ['G then L', 'Go to Lead Management'],
  ['G then P', 'Go to Pipeline'],
  ['?', 'Show keyboard shortcuts'],
]

const isTyping = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

/** Global shortcuts plus a ⌘K palette for jumping to leads and pages. */
export function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate()
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  const debounced = useDebounced(search, 200)
  const pending = useRef(null)

  const { data } = useQuery({
    queryKey: ['palette-leads', debounced],
    queryFn: () => api.get('/leads', { search: debounced, per_page: 6 }),
    enabled: open && can('leads.view') && debounced.trim().length > 1,
  })

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenChange(!open)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement) || open) return
      const key = e.key.toLowerCase()
      if (pending.current === 'g') {
        pending.current = null
        const routes = { d: '/dashboard', t: '/tasks', l: '/leads', p: '/pipeline' }
        if (routes[key]) {
          e.preventDefault()
          navigate(routes[key])
        }
        return
      }
      if (key === 'g') {
        pending.current = 'g'
        setTimeout(() => (pending.current = null), 1200)
      } else if (key === '/') {
        const input = document.querySelector('[data-page-search]')
        if (input) {
          e.preventDefault()
          input.focus()
        }
      } else if (key === 'n' && can('leads.create')) {
        e.preventDefault()
        navigate('/leads/new')
      } else if (e.key === '?') {
        e.preventDefault()
        setHelpOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange, navigate, can])

  const go = (to) => {
    onOpenChange(false)
    setSearch('')
    navigate(to)
  }
  const pages = NAV_ITEMS.filter((i) => !i.soon && (!i.permission || can(i.permission)))

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="top-[20%] translate-y-0 overflow-hidden p-0 sm:max-w-xl" showCloseButton={false}>
          <DialogHeader className="sr-only">
            <DialogTitle>Search</DialogTitle>
            <DialogDescription>Find a lead or jump to a page.</DialogDescription>
          </DialogHeader>
          <Command shouldFilter={false} className="rounded-xl">
            <CommandInput value={search} onValueChange={setSearch} placeholder="Search leads by name, email, phone or Lead ID…" />
            <CommandList className="max-h-96 p-1">
              <CommandEmpty>No matches.</CommandEmpty>
              {data?.data?.length > 0 && (
                <CommandGroup heading="Leads">
                  {data.data.map((lead) => (
                    <CommandItem key={lead.lead_id} value={`lead-${lead.lead_id}`} onSelect={() => go(`/leads/${lead.lead_id}`)}>
                      <User />
                      <span className="min-w-0 flex-1 truncate">
                        {lead.full_name} <span className="text-muted-foreground">· {lead.lead_number}</span>
                      </span>
                      <StageBadge stage={lead.stage} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              <CommandGroup heading="Go to">
                {pages
                  .filter((p) => !search || p.label.toLowerCase().includes(search.toLowerCase()))
                  .map(({ label, to, icon: Icon, shortcut }) => (
                    <CommandItem key={to} value={to} onSelect={() => go(to)}>
                      <Icon />
                      {label}
                      {shortcut && <CommandShortcut>{shortcut}</CommandShortcut>}
                    </CommandItem>
                  ))}
              </CommandGroup>
              <CommandGroup heading="Actions">
                {can('leads.create') && (
                  <CommandItem value="new-lead" onSelect={() => go('/leads/new')}>
                    <Plus /> Add a new lead <CommandShortcut>N</CommandShortcut>
                  </CommandItem>
                )}
                <CommandItem
                  value="shortcuts"
                  onSelect={() => {
                    onOpenChange(false)
                    setHelpOpen(true)
                  }}
                >
                  <Keyboard /> Keyboard shortcuts <CommandShortcut>?</CommandShortcut>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Keyboard className="size-5" aria-hidden /> Keyboard shortcuts
            </DialogTitle>
            <DialogDescription>Shortcuts work anywhere except while typing in a field.</DialogDescription>
          </DialogHeader>
          <dl className="grid gap-2 text-sm">
            {SHORTCUTS.map(([keys, label]) => (
              <div key={keys} className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>
                  <kbd className="rounded-md border bg-muted px-1.5 py-0.5 font-sans text-xs font-medium">{keys}</kbd>
                </dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function SearchTrigger({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full max-w-sm items-center gap-2 rounded-lg border bg-muted/60 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted"
    >
      <Search className="size-4" aria-hidden />
      <span className="flex-1 text-left">Search leads or pages…</span>
      <kbd className="rounded border bg-white px-1.5 text-[11px] font-medium">⌘K</kbd>
    </button>
  )
}
