import { Settings } from 'lucide-react'
import { Link } from 'react-router'

import { ROLE_LABELS } from '@/auth/roles'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'

// Temporary welcome page; feature 26 builds the role dashboards here.
export default function DashboardPage() {
  const { user } = useAuth()
  if (!user) {
    return null
  }

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.first_name}`}
        description={`You are signed in as ${ROLE_LABELS[user.role].toLowerCase()}.`}
      />
      <section className="max-w-xl rounded-xl border bg-card p-6 shadow-xs">
        <h2 className="text-base font-semibold">Your workspace</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The pages for your role appear in the sidebar as they are released. You can already
          review your account and change your password in Settings.
        </p>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/settings">
            <Settings aria-hidden="true" />
            Open Settings
          </Link>
        </Button>
      </section>
    </>
  )
}
