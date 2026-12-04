import { useState } from 'react'
import { ChevronDown, LogOut, Menu } from 'lucide-react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { UserAvatar } from '@/components/common/layout'
import { Pill } from '@/components/common/badges'
import { useAuth } from '@/features/auth/AuthProvider'
import { ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { DemoTools } from './DemoTools'
import { hasOwnNav } from './nav'
import { NotificationBell } from './NotificationBell'
import { Sidebar } from './Sidebar'

function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2 px-1.5">
          <UserAvatar user={user} />
          <span className="hidden text-sm font-semibold md:inline">{user.name}</span>
          <ChevronDown className="hidden size-4 md:inline" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="text-sm font-semibold">{user.name}</div>
          <div className="text-xs font-normal text-muted-foreground">{user.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            await logout()
            navigate('/login', { replace: true })
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppShell() {
  const { user } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />

  return (
    <div className="flex h-dvh overflow-hidden bg-page">
      <div className="hidden lg:block">
        <Sidebar />
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-60 border-0 p-0 sm:max-w-60" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className={cn('flex h-14 shrink-0 items-center gap-2 border-b bg-white px-4 lg:px-6', hasOwnNav(user.role) && 'lg:hidden')}>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <Menu className="size-5" />
          </Button>
          <div className="flex-1" />
          <Pill tone="brand" className="hidden h-7 px-3 text-[11px] normal-case sm:inline-flex">
            {ROLE_LABELS[user.role]}
          </Pill>
          <DemoTools />
          <NotificationBell />
          <UserMenu />
        </header>
        {/* Positioned, so hidden absolute elements stay inside this scroll area instead of stretching the page. */}
        <main className="scrollbar-thin relative flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1500px] p-4 lg:p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
