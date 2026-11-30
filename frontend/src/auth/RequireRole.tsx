import { ShieldX } from 'lucide-react'
import { Link, Outlet } from 'react-router'

import { FullPageState } from '@/components/FullPageState'
import { Button } from '@/components/ui/button'

import type { Role } from './roles'
import { useAuth } from './useAuth'

/** Hides a page from roles that cannot use it. The API still enforces access. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth()

  if (user && roles.includes(user.role)) {
    return <Outlet />
  }
  return (
    <FullPageState
      icon={<ShieldX />}
      title="You do not have access to this page"
      message="Your role cannot use this part of WeighIn."
      action={
        <Button asChild variant="outline">
          <Link to="/">Go to Dashboard</Link>
        </Button>
      }
    />
  )
}
