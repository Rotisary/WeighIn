import { Ban, Boxes, History, Pencil, Warehouse as WarehouseIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'

import {
  useWarehouse,
  useWarehouseIntakes,
  useWarehouseInventory,
  type WarehouseIntake,
  type WarehouseInventoryItem,
} from '@/api/warehouses'
import { BackLink } from '@/components/BackLink'
import { DataTable, type Column } from '@/components/DataTable'
import { DetailCard, DetailList } from '@/components/DetailCard'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { EmptyState } from '@/components/States'
import { ActiveBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate, formatKg } from '@/lib/format'
import { usePageParam } from '@/lib/useListParams'

import { DeactivateWarehouseDialog } from './DeactivateWarehouseDialog'

const INVENTORY_COLUMNS: Column<WarehouseInventoryItem>[] = [
  { key: 'crop', header: 'Crop', cell: (row) => <span className="font-medium">{row.crop.name}</span> },
  { key: 'quantity', header: 'Stored quantity', align: 'right', cell: (row) => formatKg(row.total_quantity) },
]

const INTAKE_COLUMNS: Column<WarehouseIntake>[] = [
  {
    key: 'reference',
    header: 'Delivery',
    cell: (intake) => (
      <Link to={`/deliveries/${intake.delivery_reference}`} className="font-medium text-primary hover:underline">
        {intake.delivery_reference}
      </Link>
    ),
  },
  { key: 'farmer', header: 'Farmer', cell: (intake) => intake.farmer.full_name },
  { key: 'crop', header: 'Crop', cell: (intake) => intake.crop.name },
  { key: 'quantity', header: 'Quantity stored', align: 'right', cell: (intake) => formatKg(intake.quantity_stored) },
  { key: 'date', header: 'Storage date', cell: (intake) => formatDate(intake.storage_date) },
  { key: 'by', header: 'Stored by', cell: (intake) => intake.stored_by.full_name },
]

function WarehouseInventoryCard({ id }: { id: number }) {
  const inventory = useWarehouseInventory(id)
  return (
    <DetailCard title="Inventory by crop" icon={<Boxes />}>
      <DataTable
        label="Inventory by crop"
        columns={INVENTORY_COLUMNS}
        rows={inventory.data?.items}
        rowKey={(row) => row.crop.id}
        isLoading={inventory.isPending}
        error={inventory.error}
        onRetry={() => void inventory.refetch()}
        empty={<EmptyState title="Nothing stored yet" description="Produce stored here appears by crop." />}
      />
    </DetailCard>
  )
}

function IntakeHistoryCard({ id }: { id: number }) {
  const [page, setPage] = usePageParam('intakes_page')
  const intakes = useWarehouseIntakes(id, page)
  return (
    <DetailCard title="Intake history" icon={<History />}>
      <DataTable
        label="Intake history"
        columns={INTAKE_COLUMNS}
        rows={intakes.data?.results}
        rowKey={(intake) => intake.delivery_reference}
        isLoading={intakes.isPending}
        error={intakes.error}
        onRetry={() => void intakes.refetch()}
        empty={<EmptyState title="No intakes yet" description="Accepted deliveries stored here appear in this list." />}
      />
      <Pagination page={page} count={intakes.data?.count ?? 0} noun="intakes" onPageChange={setPage} />
    </DetailCard>
  )
}

export default function WarehouseDetailPage() {
  const id = Number(useParams().id)
  const warehouse = useWarehouse(id)
  const [deactivating, setDeactivating] = useState(false)

  if (warehouse.isPending) {
    return <DetailSkeleton />
  }
  if (warehouse.error) {
    return (
      <>
        <BackLink to="/warehouses" label="Back to warehouses" />
        <DetailError error={warehouse.error} noun="warehouse" onRetry={() => void warehouse.refetch()} />
      </>
    )
  }

  const data = warehouse.data
  return (
    <>
      <BackLink to="/warehouses" label="Back to warehouses" />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {data.name}
            <ActiveBadge isActive={data.is_active} />
          </span>
        }
        description={data.location}
        actions={
          <>
            {data.is_active ? (
              <Button variant="outline" onClick={() => setDeactivating(true)}>
                <Ban aria-hidden="true" />
                Deactivate
              </Button>
            ) : null}
            <Button asChild>
              <Link to={`/warehouses/${data.id}/edit`}>
                <Pencil aria-hidden="true" />
                Edit warehouse
              </Link>
            </Button>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <DetailCard title="Warehouse details" icon={<WarehouseIcon />}>
          <DetailList
            items={[
              ['Name', data.name],
              ['Location', data.location],
              ['Description', data.description],
              ['Status', <ActiveBadge key="status" isActive={data.is_active} />],
              ['Added on', formatDate(data.created_at)],
              ['Last updated', formatDate(data.updated_at)],
            ]}
          />
        </DetailCard>
        <WarehouseInventoryCard id={data.id} />
      </div>
      <IntakeHistoryCard id={data.id} />
      <DeactivateWarehouseDialog warehouse={deactivating ? data : null} onClose={() => setDeactivating(false)} />
    </>
  )
}
