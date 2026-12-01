import { ClipboardCheck, ClipboardList, PackagePlus, Scale, Truck } from 'lucide-react'
import { Link } from 'react-router'

import { useDeliveries, usePendingInspections } from '@/api/deliveries'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/PageHeader'
import { StatCard } from '@/components/StatCard'
import { formatCount } from '@/lib/format'

import { RecentDeliveries, Shortcuts } from './DashboardParts'

// Officers and inspectors get no statistics endpoint (decision 9); these
// dashboards only use the `count` of lists their role can already read.

function useCount(status: string) {
  const query = useDeliveries({ status, page_size: 1 })
  return query.data?.count
}

const countText = (count: number | undefined) => (count === undefined ? undefined : formatCount(count))

export function OfficerDashboard() {
  const { user } = useAuth()
  const registered = useCount('REGISTERED')
  const awaiting = useCount('AWAITING_INSPECTION')
  const accepted = useCount('ACCEPTED')
  const recent = useDeliveries({ page_size: 5 })

  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.first_name ?? ''}`}
        description="Your deliveries, plus accepted deliveries ready for warehouse intake."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Awaiting weighing"
          icon={<Scale />}
          tone="warning"
          value={countText(registered)}
          context="Deliveries you registered that still need weighing"
        />
        <StatCard
          label="Awaiting inspection"
          icon={<ClipboardCheck />}
          value={countText(awaiting)}
          context="Your weighed deliveries with the quality inspectors"
        />
        <StatCard
          label="Ready for storage"
          icon={<PackagePlus />}
          value={countText(accepted)}
          context={<Link to="/deliveries?status=ACCEPTED" className="text-primary hover:underline">Accepted deliveries to store</Link>}
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <RecentDeliveries query={recent} empty="Register a delivery when a farmer arrives with produce." />
        <Shortcuts
          items={[
            { label: 'Register delivery', icon: Truck, to: '/deliveries/new' },
            { label: 'Weighing queue', icon: Scale, to: '/weighing' },
            { label: 'Ready for storage', icon: PackagePlus, to: '/deliveries?status=ACCEPTED' },
          ]}
        />
      </div>
    </>
  )
}

export function InspectorDashboard() {
  const { user } = useAuth()
  const queue = usePendingInspections(1)
  const visible = useDeliveries({ page_size: 1 })
  const pending = queue.data?.count
  // An inspector's delivery list holds exactly the deliveries awaiting
  // inspection plus the ones they assessed (decision 9).
  const assessed = pending === undefined || visible.data === undefined ? undefined : visible.data.count - pending

  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.first_name ?? ''}`}
        description="Weighed deliveries waiting for quality inspection, and the deliveries you assessed."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Awaiting inspection"
          icon={<ClipboardCheck />}
          tone="warning"
          value={countText(pending)}
          context="Oldest first in the inspection queue"
        />
        <StatCard
          label="Assessed by you"
          icon={<ClipboardList />}
          value={countText(assessed)}
          context="Deliveries you passed or failed"
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <RecentDeliveries
          query={queue}
          title="Inspection queue"
          viewAll="/quality-assessments"
          empty="No deliveries are waiting for inspection."
          extraColumn={{
            key: 'assess',
            header: <span className="sr-only">Actions</span>,
            align: 'right',
            cell: (d) => (
              <Link to={`/deliveries/${d.delivery_reference}/assess`} className="font-medium text-primary hover:underline">
                Assess
              </Link>
            ),
          }}
        />
        <Shortcuts
          items={[
            { label: 'Quality assessments', icon: ClipboardCheck, to: '/quality-assessments' },
            { label: 'Deliveries', icon: Truck, to: '/deliveries' },
          ]}
        />
      </div>
    </>
  )
}
