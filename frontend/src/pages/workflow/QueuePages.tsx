import { ClipboardCheck, Scale } from 'lucide-react'
import { Link } from 'react-router'

import { useDeliveries, usePendingInspections, type Delivery } from '@/api/deliveries'
import { useAuth } from '@/auth/useAuth'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { EmptyState } from '@/components/States'
import { Button } from '@/components/ui/button'
import { deliveryActions } from '@/lib/deliveryActions'
import { formatDate, formatKg } from '@/lib/format'
import { usePageParam } from '@/lib/useListParams'

function referenceColumn(): Column<Delivery> {
  return {
    key: 'reference',
    header: 'Reference',
    cell: (delivery) => (
      <Link to={`/deliveries/${delivery.delivery_reference}`} className="font-medium text-primary hover:underline">
        {delivery.delivery_reference}
      </Link>
    ),
  }
}

const farmerColumn: Column<Delivery> = {
  key: 'farmer',
  header: 'Farmer',
  cell: (delivery) => (
    <div className="flex flex-col leading-tight">
      <span>{delivery.farmer.full_name}</span>
      <span className="text-xs text-muted-foreground">{delivery.farmer.farmer_code}</span>
    </div>
  ),
}

/** Registered deliveries waiting to be weighed. */
export function WeighingQueuePage() {
  const { user } = useAuth()
  const [page, setPage] = usePageParam('page')
  const queue = useDeliveries({ status: 'REGISTERED', page })
  const isOfficer = user?.role === 'RECEIVING_OFFICER'

  const columns: Column<Delivery>[] = [
    referenceColumn(),
    farmerColumn,
    { key: 'crop', header: 'Crop', cell: (delivery) => delivery.crop.name },
    { key: 'estimated', header: 'Est. quantity', align: 'right', cell: (delivery) => formatKg(delivery.estimated_quantity) },
    { key: 'date', header: 'Delivery date', cell: (delivery) => formatDate(delivery.delivery_date) },
    { key: 'received', header: 'Received by', cell: (delivery) => delivery.received_by.full_name },
  ]
  if (isOfficer) {
    columns.push({
      key: 'action',
      header: <span className="sr-only">Action</span>,
      align: 'right',
      cell: (delivery) =>
        deliveryActions(delivery, user).includes('weigh') ? (
          <Button asChild size="sm">
            <Link to={`/deliveries/${delivery.delivery_reference}/weighing`}>Record weighing</Link>
          </Button>
        ) : null,
    })
  }

  return (
    <>
      <PageHeader
        title="Weighing"
        description={
          isOfficer
            ? 'Your registered deliveries waiting to be weighed.'
            : 'Registered deliveries waiting to be weighed. Receiving officers record the weights.'
        }
      />
      <section className="rounded-xl border bg-card shadow-xs">
        <DataTable
          label="Deliveries waiting to be weighed"
          columns={columns}
          rows={queue.data?.results}
          rowKey={(delivery) => delivery.id}
          isLoading={queue.isPending}
          error={queue.error}
          onRetry={() => void queue.refetch()}
          empty={<EmptyState icon={<Scale aria-hidden="true" />} title="Nothing to weigh" description="Every registered delivery has been weighed." />}
        />
        <Pagination page={page} count={queue.data?.count ?? 0} noun="deliveries" onPageChange={setPage} />
      </section>
    </>
  )
}

/** Deliveries awaiting inspection, oldest first. */
export function InspectionQueuePage() {
  const { user } = useAuth()
  const [page, setPage] = usePageParam('page')
  const queue = usePendingInspections(page)
  const isInspector = user?.role === 'QUALITY_INSPECTOR'

  const columns: Column<Delivery>[] = [
    referenceColumn(),
    farmerColumn,
    { key: 'crop', header: 'Crop', cell: (delivery) => delivery.crop.name },
    { key: 'net', header: 'Net weight', align: 'right', cell: (delivery) => formatKg(delivery.net_weight) },
    { key: 'date', header: 'Delivery date', cell: (delivery) => formatDate(delivery.delivery_date) },
    { key: 'waiting', header: 'Weighed', cell: (delivery) => formatDate(delivery.updated_at) },
  ]
  if (isInspector) {
    columns.push({
      key: 'action',
      header: <span className="sr-only">Action</span>,
      align: 'right',
      cell: (delivery) => (
        <Button asChild size="sm">
          <Link to={`/deliveries/${delivery.delivery_reference}/assess`}>Assess</Link>
        </Button>
      ),
    })
  }

  return (
    <>
      <PageHeader
        title="Quality Assessments"
        description={
          isInspector
            ? 'Weighed deliveries waiting for your inspection, oldest first.'
            : 'Weighed deliveries waiting for a quality inspector, oldest first.'
        }
      />
      <section className="rounded-xl border bg-card shadow-xs">
        <DataTable
          label="Deliveries awaiting inspection"
          columns={columns}
          rows={queue.data?.results}
          rowKey={(delivery) => delivery.id}
          isLoading={queue.isPending}
          error={queue.error}
          onRetry={() => void queue.refetch()}
          empty={
            <EmptyState
              icon={<ClipboardCheck aria-hidden="true" />}
              title="Nothing awaiting inspection"
              description="Deliveries appear here once they are weighed."
            />
          }
        />
        <Pagination page={page} count={queue.data?.count ?? 0} noun="deliveries" onPageChange={setPage} />
      </section>
    </>
  )
}
