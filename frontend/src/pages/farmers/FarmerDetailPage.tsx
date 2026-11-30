import { Ban, IdCard, Pencil, Receipt, Sigma, Truck, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'

import {
  GENDER_LABELS,
  useFarmer,
  useFarmerDeliveries,
  useFarmerPayments,
  useFarmerSummary,
  type Delivery,
  type FarmerPayment,
} from '@/api/farmers'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { DataTable, type Column } from '@/components/DataTable'
import { DetailCard, DetailList } from '@/components/DetailCard'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { EmptyState, ErrorState } from '@/components/States'
import { ActiveBadge, StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCount, formatDate, formatKg, formatNaira } from '@/lib/format'
import { usePageParam } from '@/lib/useListParams'

import { DeactivateFarmerDialog } from './DeactivateFarmerDialog'

const DELIVERY_COLUMNS: Column<Delivery>[] = [
  {
    key: 'reference',
    header: 'Reference',
    cell: (d) => (
      <Link to={`/deliveries/${d.delivery_reference}`} className="font-medium text-primary hover:underline">
        {d.delivery_reference}
      </Link>
    ),
  },
  { key: 'crop', header: 'Crop', cell: (d) => d.crop.name },
  { key: 'date', header: 'Delivery date', cell: (d) => formatDate(d.delivery_date) },
  { key: 'net', header: 'Net weight', align: 'right', cell: (d) => formatKg(d.net_weight) },
  { key: 'status', header: 'Status', cell: (d) => <StatusBadge status={d.status} /> },
]

const PAYMENT_COLUMNS: Column<FarmerPayment>[] = [
  { key: 'reference', header: 'Reference', cell: (p) => <span className="font-medium">{p.payment_reference}</span> },
  {
    key: 'delivery',
    header: 'Delivery',
    cell: (p) => (
      <Link to={`/deliveries/${p.delivery_reference}`} className="text-primary hover:underline">
        {p.delivery_reference}
      </Link>
    ),
  },
  { key: 'quantity', header: 'Accepted', align: 'right', cell: (p) => formatKg(p.accepted_quantity) },
  { key: 'total', header: 'Total', align: 'right', cell: (p) => formatNaira(p.total_amount) },
  { key: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
  { key: 'paid', header: 'Payment date', cell: (p) => formatDate(p.payment_date) },
]

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 px-5 py-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      {note ? <div className="mt-0.5 text-xs text-muted-foreground">{note}</div> : null}
    </div>
  )
}

function FarmerTotalsCard({ id }: { id: number }) {
  const summary = useFarmerSummary(id, true)
  let body
  if (summary.isPending) {
    body = <Skeleton className="m-5 h-16" />
  } else if (summary.error) {
    body = <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
  } else {
    const totals = summary.data
    body = (
      <div className="grid divide-y sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
        <Stat label="Deliveries" value={formatCount(totals.delivery_count)} />
        <Stat label="Produce supplied" value={formatKg(totals.quantity_supplied)} note="Net weight of weighed deliveries" />
        <Stat label="Accepted" value={formatKg(totals.quantity_accepted)} note="Passed quality inspection" />
        <Stat
          label="Outstanding payments"
          value={formatNaira(totals.payments.pending_amount)}
          note={`${formatCount(totals.payments.pending_count)} pending; ${formatNaira(totals.payments.paid_amount)} paid`}
        />
      </div>
    )
  }
  return (
    <DetailCard title="Totals" icon={<Sigma />}>
      {body}
    </DetailCard>
  )
}

function FarmerHistory({ id }: { id: number }) {
  const [deliveriesPage, setDeliveriesPage] = usePageParam('deliveries_page')
  const [paymentsPage, setPaymentsPage] = usePageParam('payments_page')
  const deliveries = useFarmerDeliveries(id, deliveriesPage, true)
  const payments = useFarmerPayments(id, paymentsPage, true)

  return (
    <>
      <DetailCard title="Delivery history" icon={<Truck />}>
        <DataTable
          label="Delivery history"
          columns={DELIVERY_COLUMNS}
          rows={deliveries.data?.results}
          rowKey={(d) => d.id}
          isLoading={deliveries.isPending}
          error={deliveries.error}
          onRetry={() => void deliveries.refetch()}
          empty={<EmptyState title="No deliveries yet" description="Deliveries registered for this farmer appear here." />}
        />
        <Pagination
          page={deliveriesPage}
          count={deliveries.data?.count ?? 0}
          noun="deliveries"
          onPageChange={setDeliveriesPage}
        />
      </DetailCard>
      <DetailCard title="Payment history" icon={<Receipt />}>
        <DataTable
          label="Payment history"
          columns={PAYMENT_COLUMNS}
          rows={payments.data?.results}
          rowKey={(p) => p.id}
          isLoading={payments.isPending}
          error={payments.error}
          onRetry={() => void payments.refetch()}
          empty={<EmptyState title="No payments yet" description="Payment records for accepted deliveries appear here." />}
        />
        <Pagination
          page={paymentsPage}
          count={payments.data?.count ?? 0}
          noun="payments"
          onPageChange={setPaymentsPage}
        />
      </DetailCard>
    </>
  )
}

export default function FarmerDetailPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const farmer = useFarmer(id)
  const [deactivating, setDeactivating] = useState(false)

  if (farmer.isPending) {
    return <DetailSkeleton />
  }
  if (farmer.error) {
    return (
      <>
        <BackLink to="/farmers" label="Back to farmers" />
        <DetailError error={farmer.error} noun="farmer" onRetry={() => void farmer.refetch()} />
      </>
    )
  }

  const data = farmer.data
  return (
    <>
      <BackLink to="/farmers" label="Back to farmers" />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {data.full_name}
            <ActiveBadge isActive={data.is_active} />
          </span>
        }
        description={`${data.farmer_code} · registered ${formatDate(data.created_at)}`}
        actions={
          isAdmin ? (
            <>
              {data.is_active ? (
                <Button variant="outline" onClick={() => setDeactivating(true)}>
                  <Ban aria-hidden="true" />
                  Deactivate
                </Button>
              ) : null}
              <Button asChild>
                <Link to={`/farmers/${data.id}/edit`}>
                  <Pencil aria-hidden="true" />
                  Edit farmer
                </Link>
              </Button>
            </>
          ) : null
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <DetailCard title="Personal information" icon={<UserRound />}>
          <DetailList
            items={[
              ['First name', data.first_name],
              ['Last name', data.last_name],
              ['Gender', GENDER_LABELS[data.gender]],
              ['Phone number', data.phone_number],
              ['Address', data.address],
            ]}
          />
        </DetailCard>
        <DetailCard title="Registration" icon={<IdCard />}>
          <DetailList
            items={[
              ['Farmer code', data.farmer_code],
              ['Registered on', formatDate(data.created_at)],
              ['State', data.state],
              ['LGA', data.lga],
              ['Status', <ActiveBadge key="status" isActive={data.is_active} />],
            ]}
          />
        </DetailCard>
      </div>

      {isAdmin ? (
        <>
          <FarmerTotalsCard id={data.id} />
          <FarmerHistory id={data.id} />
        </>
      ) : null}

      <DeactivateFarmerDialog farmer={deactivating ? data : null} onClose={() => setDeactivating(false)} />
    </>
  )
}
