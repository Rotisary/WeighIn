import { Boxes, ClipboardCheck, FileText, PackagePlus, Receipt, Truck, UserPlus, Wallet, Warehouse } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'

import { useDashboardOverview, useRecentActivity, type Period } from '@/api/dashboard'
import { useDeliveries } from '@/api/deliveries'
import { useAuth } from '@/auth/useAuth'
import { DetailCard } from '@/components/DetailCard'
import { PageHeader } from '@/components/PageHeader'
import { StatCard } from '@/components/StatCard'
import { ErrorState } from '@/components/States'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCount, formatDate, formatDateTime, formatKg, formatNaira } from '@/lib/format'
import { statusLabel } from '@/lib/status'

import { CropChart, DeliveriesOverTimeChart, StatusChart } from './DashboardCharts'
import { RecentDeliveries, Shortcuts } from './DashboardParts'

function usePeriod(): [Period, (key: keyof Period, value: string) => void, () => void] {
  const [params, setParams] = useSearchParams()
  const period: Period = {}
  for (const key of ['date_from', 'date_to'] as const) {
    const value = params.get(key)
    if (value) {
      period[key] = value
    }
  }
  function update(changes: Record<string, string>) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(changes)) {
          if (value) {
            next.set(key, value)
          } else {
            next.delete(key)
          }
        }
        return next
      },
      { replace: true },
    )
  }
  return [period, (key, value) => update({ [key]: value }), () => update({ date_from: '', date_to: '' })]
}

function periodText(period: Period): string {
  if (period.date_from && period.date_to) {
    return `Deliveries dated ${formatDate(period.date_from)} to ${formatDate(period.date_to)}.`
  }
  if (period.date_from) {
    return `Deliveries dated from ${formatDate(period.date_from)}.`
  }
  if (period.date_to) {
    return `Deliveries dated up to ${formatDate(period.date_to)}.`
  }
  return 'All deliveries to date.'
}

function PeriodPicker() {
  const [period, setDate, clear] = usePeriod()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="date"
        aria-label="Period from"
        className="w-38"
        value={period.date_from ?? ''}
        onChange={(event) => setDate('date_from', event.target.value)}
      />
      <span className="text-sm text-muted-foreground">to</span>
      <Input
        type="date"
        aria-label="Period to"
        className="w-38"
        value={period.date_to ?? ''}
        onChange={(event) => setDate('date_to', event.target.value)}
      />
      {period.date_from || period.date_to ? (
        <Button variant="ghost" size="sm" onClick={clear}>
          All time
        </Button>
      ) : null}
    </div>
  )
}

function RecentActivity() {
  const activity = useRecentActivity()
  let body: ReactNode
  if (activity.isPending) {
    body = <Skeleton className="m-5 h-40" />
  } else if (activity.error) {
    body = <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
  } else if (activity.data.results.length === 0) {
    body = <p className="px-5 py-8 text-center text-sm text-muted-foreground">No activity yet.</p>
  } else {
    body = (
      <ul className="divide-y" aria-label="Recent activity">
        {activity.data.results.slice(0, 8).map((entry, index) => (
          <li key={`${entry.delivery_reference}-${entry.changed_at}-${index}`} className="px-5 py-2.5 text-sm">
            <div>
              <span className="font-medium">{entry.changed_by.full_name}</span>{' '}
              {entry.from_status ? 'moved' : 'registered'}{' '}
              <Link to={`/deliveries/${entry.delivery_reference}`} className="font-medium text-primary hover:underline">
                {entry.delivery_reference}
              </Link>
              {entry.from_status ? ` from ${statusLabel(entry.from_status)} to ${statusLabel(entry.to_status)}` : ''}
            </div>
            <div className="text-xs text-muted-foreground">{formatDateTime(entry.changed_at)}</div>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <DetailCard title="Recent activity" icon={<ClipboardCheck />}>
      {body}
    </DetailCard>
  )
}

export default function AdminDashboard() {
  const { user } = useAuth()
  const [period] = usePeriod()
  const overview = useDashboardOverview(period)
  const recent = useDeliveries({ page_size: 5 })
  const totals = overview.data?.totals

  return (
    <>
      <PageHeader title={`Welcome, ${user?.first_name ?? ''}`} description={periodText(period)} actions={<PeriodPicker />} />
      {overview.error ? (
        <section className="rounded-xl border bg-card shadow-xs">
          <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
        </section>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Deliveries"
              icon={<Truck />}
              value={totals && formatCount(totals.total_deliveries)}
              context={totals && `${formatCount(totals.total_farmers)} farmers registered`}
            />
            <StatCard
              label="Awaiting inspection"
              icon={<ClipboardCheck />}
              tone="warning"
              value={totals && formatCount(totals.awaiting_inspection)}
              context={
                totals &&
                `${formatCount(totals.accepted_deliveries)} passed and ${formatCount(totals.rejected_deliveries)} failed inspection`
              }
            />
            <StatCard
              label="Produce stored"
              icon={<Warehouse />}
              value={totals && formatKg(totals.quantity_stored)}
              context={totals && `Of ${formatKg(totals.quantity_received)} received (net weight)`}
            />
            <StatCard
              label="Outstanding payments"
              icon={<Wallet />}
              tone="warning"
              value={totals && formatNaira(totals.outstanding_payment_amount)}
              context={
                totals &&
                `${formatCount(totals.pending_payments)} pending; ${formatNaira(totals.completed_payment_amount)} paid`
              }
            />
          </div>
          {overview.data ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <DeliveriesOverTimeChart rows={overview.data.by_date} />
              <StatusChart rows={overview.data.by_status} />
            </div>
          ) : (
            <Skeleton className="h-72 w-full rounded-xl" />
          )}
        </>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <RecentDeliveries query={recent} />
        <RecentActivity />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {overview.data ? <CropChart rows={overview.data.by_crop} /> : <div />}
        <Shortcuts
          items={[
            { label: 'Register farmer', icon: UserPlus, to: '/farmers/new' },
            { label: 'Create payment', icon: Receipt, to: '/payments/new' },
            { label: 'Record intake', icon: PackagePlus, to: '/deliveries?status=ACCEPTED' },
            { label: 'Inventory', icon: Boxes, to: '/inventory' },
            { label: 'Delivery report', icon: FileText, to: '/reports/deliveries' },
          ]}
        />
      </div>
    </>
  )
}
