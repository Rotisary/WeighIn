import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { FullPageState } from '@/components/FullPageState'
import { Button } from '@/components/ui/button'

import { hasSession } from './tokens'
import { useAuth } from './useAuth'

/** Only signed-in users get past this route; others go to sign in and come back. */
export function RequireAuth() {
  const location = useLocation()
  const { user, isLoadingUser, userError, reloadUser } = useAuth()

  if (!hasSession()) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  if (user) {
    return <Outlet />
  }
  if (userError && !isLoadingUser) {
    return (
      <FullPageState
        icon={<TriangleAlert />}
        title="Could not load your account"
        message={userError.message}
        action={<Button onClick={reloadUser}>Try again</Button>}
      />
    )
  }
  return (
    <FullPageState
      icon={<LoaderCircle className="animate-spin" />}
      title="Loading WeighIn"
      message="Checking your account..."
    />
  )
}
