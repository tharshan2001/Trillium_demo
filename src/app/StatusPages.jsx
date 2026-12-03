import { Construction, SearchX, ShieldAlert } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { navFor } from './nav'

export function ComingSoon() {
  const { slug } = useParams()
  const { user } = useAuth()
  const item = navFor(user?.role).find((i) => i.to === `/soon/${slug}`)
  return (
    <div className="rounded-xl border bg-card">
      <EmptyState
        icon={Construction}
        title={`${item?.label ?? 'This module'} is planned for a later release`}
        description="This mock covers SRS §3.1 – §3.3.8: sign-in, the dashboard and lead management. Other TVI Team Portal modules follow in later phases."
        action={
          <Button asChild size="sm" className="mt-2">
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        }
        className="py-20"
      />
    </div>
  )
}

export function NotFound() {
  return (
    <div className="rounded-xl border bg-card">
      <EmptyState
        icon={SearchX}
        title="Page not found"
        description="The page you are looking for does not exist or has moved."
        action={
          <Button asChild size="sm" className="mt-2">
            <Link to="/dashboard">Go to dashboard</Link>
          </Button>
        }
        className="py-20"
      />
    </div>
  )
}

/** Route guard for pages that need a permission. */
export function RequirePermission({ permission, children }) {
  const { user, can } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (!can(permission)) {
    return (
      <div className="rounded-xl border bg-card">
        <EmptyState
          icon={ShieldAlert}
          title="You don't have access to this page"
          description="Your role does not include this module. Contact your administrator if you need access."
          className="py-20"
        />
      </div>
    )
  }
  return children
}
